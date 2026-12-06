r"""Windows 11 Setup Simulator 36.0.26330.8130 — 本地服务器。

除了静态文件，还提供三个只在本机运行的 Temp 文件接口：
  POST /api/save   {"name": "notes.txt", "content": "..."}  → %TEMP%\windows11-sim\notes.txt
  GET  /api/list                                        → 列出该目录
  GET  /api/load?name=notes.txt                         → 读取文件内容
26330.2139a: GET /api/bridge/status|/api/bridge/roots|/api/local/commands;
  POST /api/bridge/request | /api/local/run | /api/local/search | /api/local/tree.
语言包与脚本通过 fetch 加载，必须走 http://127.0.0.1 。
"""
import http.server
import imaplib
import json
import locale
import os
import re
import smtplib
import urllib.request
import urllib.error
import time
import sys
import subprocess
import shlex
import socket
import socketserver
import ssl
import tempfile
import urllib.parse
import webbrowser
import email.message
import email.parser
import email.header
import email.utils
import email.policy

PORT = 8765
WEBROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(WEBROOT)
STORE = os.path.join(tempfile.gettempdir(), "windows11-sim")
os.makedirs(STORE, exist_ok=True)


def safe_name(name):
    name = str(name or "file.txt").replace("\\", "/").split("/")[-1]
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(". ")
    if not name:
        return "file.txt"
    ext = os.path.splitext(name)[1].lower()
    if ext not in {".txt", ".md", ".log", ".json"}:
        name = (os.path.splitext(name)[0] or "file") + ".txt"
    return name


MAX_CONTENT = 512 * 1024

# ---------- v21.0：真实邮件（SMTP 发送 / IMAP 收件），仅监听本机 ----------
MAIL_TIMEOUT = 20
MAIL_MAX_BODY = 256 * 1024


def _mstr(data, key, default=""):
    v = data.get(key, default)
    return v if isinstance(v, str) else default


def _mport(data, key, default):
    try:
        p = int(data.get(key) or default)
    except (TypeError, ValueError):
        p = default
    return max(1, min(65535, p))


def _smtp_open(data):
    """按配置建立 SMTP 连接并完成登录，失败时抛出异常由上层转成错误文案。"""
    host = _mstr(data, "host").strip()
    if not host:
        raise ValueError("缺少 SMTP 服务器地址")
    security = _mstr(data, "security", "ssl")
    port = _mport(data, "port", 465 if security == "ssl" else 587)
    if security == "ssl":
        client = smtplib.SMTP_SSL(host, port, timeout=MAIL_TIMEOUT,
                                  context=ssl.create_default_context())
    else:
        client = smtplib.SMTP(host, port, timeout=MAIL_TIMEOUT)
        client.ehlo()
        if security == "starttls":
            client.starttls(context=ssl.create_default_context())
            client.ehlo()
    user = _mstr(data, "user").strip()
    if user:
        # 授权码从网页复制时常带空格或换行，必须去掉否则认证必失败
        client.login(user, _mstr(data, "password").strip())
    return client


NETEASE_DOMAINS = ("yeah.net", "163.com", "126.com", "188.com", "vip.163.com")


def _mail_error(exc):
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        code = getattr(exc, "smtp_code", "") or ""
        raw = getattr(exc, "smtp_error", b"") or b""
        detail = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw)
        detail = re.sub(r"\s+", " ", detail).strip()[:200]
        tip = "SMTP 认证失败：请检查邮箱账号与授权码"
        if detail:
            tip += "（服务器返回 " + str(code) + " " + detail + "）"
        return tip
    if isinstance(exc, imaplib.IMAP4.error):
        return "IMAP 登录或读取失败：" + str(exc)[:200]
    return str(exc)[:300]


def _imap_identify(box, host):
    """网易系 IMAP 必须先发 ID 命令，否则登录会被判为不安全并拒绝。"""
    if not any(host.lower().endswith(d) for d in NETEASE_DOMAINS):
        return
    try:
        box._simple_command("ID", '("name" "Windows11Sim" "version" "1.0")')
    except Exception:
        pass


def mail_send(data):
    to = [a.strip() for a in re.split(r"[,;]", _mstr(data, "to")) if a.strip()]
    if not to or any("@" not in a for a in to):
        return {"ok": False, "error": "收件人地址无效"}
    cc = [a.strip() for a in re.split(r"[,;]", _mstr(data, "cc")) if a.strip()]
    sender = _mstr(data, "from").strip() or _mstr(data, "user").strip()
    if not sender or "@" not in sender:
        return {"ok": False, "error": "缺少有效的发件人地址"}
    subject = _mstr(data, "subject")[:200]
    body = _mstr(data, "body")
    if len(body.encode("utf-8")) > MAIL_MAX_BODY:
        return {"ok": False, "error": "正文超过 256KB 限制"}
    msg = email.message.EmailMessage()
    msg["From"] = sender
    msg["To"] = ", ".join(to)
    if cc:
        msg["Cc"] = ", ".join(cc)
    msg["Subject"] = subject or "(无主题)"
    msg["Date"] = email.utils.formatdate(localtime=True)
    msg["Message-ID"] = email.utils.make_msgid()
    msg.set_content(body, subtype="plain", charset="utf-8")
    try:
        client = _smtp_open(data)
    except (smtplib.SMTPException, OSError, ValueError) as exc:
        return {"ok": False, "error": _mail_error(exc)}
    try:
        client.send_message(msg, from_addr=sender, to_addrs=to + cc)
    except (smtplib.SMTPException, OSError) as exc:
        return {"ok": False, "error": _mail_error(exc)}
    finally:
        try:
            client.quit()
        except Exception:
            pass
    return {"ok": True, "to": to}


def mail_test(data):
    try:
        client = _smtp_open(data)
    except (smtplib.SMTPException, OSError, ValueError) as exc:
        return {"ok": False, "error": _mail_error(exc)}
    try:
        client.quit()
    except Exception:
        pass
    return {"ok": True}


def _decode_hdr(raw):
    if not raw:
        return ""
    try:
        return str(email.header.make_header(email.header.decode_header(raw)))
    except Exception:
        return raw


def mail_inbox(data):
    host = _mstr(data, "imapHost").strip() or _mstr(data, "host").strip()
    user = _mstr(data, "user").strip()
    password = _mstr(data, "password")
    if not host or not user:
        return {"ok": False, "error": "缺少 IMAP 服务器或账号"}
    port = _mport(data, "imapPort", 993)
    try:
        count = max(1, min(30, int(data.get("count") or 10)))
    except (TypeError, ValueError):
        count = 10
    security = _mstr(data, "imapSecurity", "ssl")
    try:
        if security == "none":
            box = imaplib.IMAP4(host, port, timeout=MAIL_TIMEOUT)
        else:
            box = imaplib.IMAP4_SSL(host, port, timeout=MAIL_TIMEOUT)
    except OSError as exc:
        return {"ok": False, "error": _mail_error(exc)}
    try:
        _imap_identify(box, host)
        box.login(user, password.strip())
        box.select("INBOX", readonly=True)
        typ, listing = box.search(None, "ALL")
        ids = listing[0].split() if typ == "OK" and listing else []
        messages = []
        for mid in reversed(ids[-count:]):
            typ, payload = box.fetch(mid, "(RFC822)")
            if typ != "OK":
                continue
            raw = b"".join(p[1] for p in payload if isinstance(p, tuple))
            parsed = email.parser.BytesParser(policy=email.policy.default).parsebytes(raw)
            text = ""
            try:
                if parsed.is_multipart():
                    for part in parsed.walk():
                        if part.get_content_type() == "text/plain" and not part.get_filename():
                            text = part.get_content()
                            break
                else:
                    text = parsed.get_content()
            except Exception:
                text = ""
            messages.append({
                "id": mid.decode("ascii", "replace"),
                "subject": _decode_hdr(parsed.get("Subject")) or "(无主题)",
                "from": _decode_hdr(parsed.get("From")),
                "date": _decode_hdr(parsed.get("Date")),
                "body": (text or "")[:4000],
            })
        return {"ok": True, "messages": messages}
    except (imaplib.IMAP4.error, OSError) as exc:
        return {"ok": False, "error": _mail_error(exc)}
    finally:
        try:
            box.logout()
        except Exception:
            pass



# ---------- 26330.2139a: network bridge / local runtime / disk search (127.0.0.1 only) ----------
BRIDGE_TIMEOUT = 12
BRIDGE_MAX_BYTES = 256 * 1024
BRIDGE_ALLOWED_HOSTS = {
    "api.github.com", "github.com", "www.github.com", "raw.githubusercontent.com",
    "example.com", "www.example.com", "www.baidu.com", "baidu.com",
    "www.bing.com", "bing.com", "learn.microsoft.com", "www.microsoft.com",
    "pypi.org", "www.python.org", "nodejs.org", "registry.npmjs.org",
}
# Whitelist maps a browser key to a fixed argv. No arbitrary arguments are accepted.
LOCAL_COMMANDS = {
    "ver": ["cmd", "/c", "ver"], "systeminfo": ["systeminfo"], "ipconfig": ["ipconfig"],
    "hostname": ["hostname"], "whoami": ["whoami"], "date": ["cmd", "/c", "date", "/t"],
    "tasklist": ["tasklist"], "python": [sys.executable, "--version"],
    "node": ["node", "--version"], "npm": ["npm", "--version"],
    "git": ["git", "--version"], "pingLocal": ["ping", "-n", "2", "127.0.0.1"],
    # 26330.8130: fixed-argv device / Wi-Fi readouts (no arbitrary arguments accepted).
    "wifiList": ["netsh", "wlan", "show", "networks"],
    "wifiStatus": ["netsh", "wlan", "show", "interfaces"],
    "wifiProfiles": ["netsh", "wlan", "show", "profiles"],
}
SEARCH_EXCLUDE = {".git", "__pycache__", "node_modules", ".workbuddy", "AppData",
                  ".cache", ".vscode", "dist", "build"}
SEARCH_TEXT_EXT = {".txt", ".md", ".json", ".py", ".js", ".css", ".html", ".log", ".csv", ".bat"}


def _bridge_roots():
    home = os.path.expanduser("~")
    candidates = [WEBROOT, os.path.dirname(WEBROOT), os.path.join(home, "Documents"), STORE]
    roots = []
    for p in candidates:
        try:
            rp = os.path.realpath(p)
            if os.path.isdir(rp) and rp not in roots:
                roots.append(rp)
        except OSError:
            pass
    return roots


def bridge_status():
    info = {"ok": True, "hostname": socket.gethostname(), "fqdn": socket.getfqdn(),
            "proxies": urllib.request.getproxies(), "dns": {}, "localIp": ""}
    try:
        info["localIp"] = socket.gethostbyname(socket.gethostname())
    except OSError as exc:
        info["localIp"] = "unavailable: " + str(exc)
    for host in ("api.github.com", "www.baidu.com", "pypi.org"):
        t0 = time.time()
        try:
            info["dns"][host] = {"ok": True, "ip": socket.gethostbyname(host),
                                 "ms": round((time.time() - t0) * 1000, 1)}
        except OSError as exc:
            info["dns"][host] = {"ok": False, "error": str(exc)}
    return info


def bridge_request(data):
    url = str(data.get("url") or "").strip()
    try:
        parsed = urllib.parse.urlparse(url)
    except ValueError:
        return {"ok": False, "error": "invalid url"}
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return {"ok": False, "error": "only http/https urls are allowed"}
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "::1", "0.0.0.0") or host.startswith(("10.", "192.168.", "172.")):
        return {"ok": False, "error": "private network target blocked"}
    if host not in BRIDGE_ALLOWED_HOSTS:
        return {"ok": False, "error": "host not in bridge whitelist: " + host}
    req = urllib.request.Request(url, headers={"User-Agent": "WindowsSimulatorBridge/2139a"})
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=BRIDGE_TIMEOUT) as resp:
            raw = resp.read(BRIDGE_MAX_BYTES + 1)
            status = getattr(resp, "status", 200)
            ctype = resp.headers.get("Content-Type", "")
    except urllib.error.HTTPError as exc:
        return {"ok": False, "error": "http error %s" % exc.code, "status": exc.code}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
    truncated = len(raw) > BRIDGE_MAX_BYTES
    body = raw[:BRIDGE_MAX_BYTES].decode("utf-8", errors="replace")
    return {"ok": True, "status": status, "url": url, "host": host,
            "contentType": ctype, "bytes": len(raw), "truncated": truncated,
            "ms": round((time.time() - t0) * 1000, 1), "body": body}


def local_run(data):
    key = str(data.get("cmd") or "").strip()
    argv = LOCAL_COMMANDS.get(key)
    if not argv:
        return {"ok": False, "error": "command not in whitelist", "allowed": sorted(LOCAL_COMMANDS)}
    t0 = time.time()
    try:
        proc = subprocess.run(argv, cwd=WEBROOT, capture_output=True, timeout=20, shell=False)
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
    def decode_out(raw):
        try:
            text = raw.decode("utf-8")
            if "\ufffd" not in text:
                return text
        except UnicodeDecodeError:
            pass
        try:
            return raw.decode("mbcs", errors="replace")
        except (LookupError, AttributeError):
            return raw.decode(locale.getpreferredencoding(False), errors="replace")
    stdout, stderr = decode_out(proc.stdout), decode_out(proc.stderr)
    return {"ok": True, "cmd": key, "argv": argv, "code": proc.returncode,
            "stdout": stdout[:BRIDGE_MAX_BYTES], "stderr": stderr[:BRIDGE_MAX_BYTES],
            "ms": round((time.time() - t0) * 1000, 1)}


# ---------- 26330.8130: real Wi-Fi / network mode (127.0.0.1, explicit user action) ----------
NET_MODE_FILE = os.path.join(STORE, "v8130-net-mode.json")
NET_MODES = ("bridge", "direct", "system", "offline")


def net_mode_get():
    try:
        with open(NET_MODE_FILE, "r", encoding="utf-8") as fh:
            mode = json.load(fh).get("mode", "bridge")
    except Exception:
        mode = "bridge"
    return mode if mode in NET_MODES else "bridge"


def net_mode_set(mode):
    mode = str(mode or "").strip()
    if mode not in NET_MODES:
        return {"ok": False, "error": "unknown mode", "allowed": list(NET_MODES)}
    try:
        with open(NET_MODE_FILE, "w", encoding="utf-8") as fh:
            json.dump({"mode": mode}, fh)
    except OSError as exc:
        return {"ok": False, "error": str(exc)}
    return {"ok": True, "mode": mode}


def wifi_action(data):
    """Connect/disconnect through netsh. Password lives only in a temp profile
    that is deleted immediately; it is never written to a log or a response."""
    action = str(data.get("action") or "").strip()
    if action == "list":
        return local_run({"cmd": "wifiList"})
    if action == "status":
        return local_run({"cmd": "wifiStatus"})
    if action == "disconnect":
        proc = subprocess.run(["netsh", "wlan", "disconnect"], cwd=WEBROOT,
                              capture_output=True, timeout=20, shell=False)
        return {"ok": proc.returncode == 0, "code": proc.returncode, "action": "disconnect"}
    if action != "connect":
        return {"ok": False, "error": "unknown wifi action"}
    ssid = str(data.get("ssid") or "").strip()
    password = str(data.get("password") or "")
    if not ssid or len(ssid) > 32 or any(c in ssid for c in ('"', "&", "<")):
        return {"ok": False, "error": "invalid SSID"}
    if len(password) < 8 or len(password) > 63:
        return {"ok": False, "error": "password must be 8-63 characters"}
    profile_name = "W11SIM_" + re.sub(r"[^A-Za-z0-9_-]", "_", ssid)[:24]
    xml = ('<?xml version="1.0"?>'
           '<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">'
           '<name>{n}</name><SSIDConfig><SSID><hex>{hex}</hex><name>{n}</name></SSID></SSIDConfig>'
           '<connectionType>ESS</connectionType><connectionMode>auto</connectionMode>'
           '<MSM><security><authEncryption><authentication>WPA2PSK</authentication>'
           '<encryption>AES</encryption><useOneX>false</useOneX></authEncryption>'
           '<sharedKey><keyType>passPhrase</keyType><protected>false</protected>'
           '<keyMaterial>{pw}</keyMaterial></sharedKey></security></MSM></WLANProfile>').format(
               n=xml_escape(profile_name), hex=ssid.encode("utf-8").hex().upper(),
               pw=xml_escape(password))
    profile_path = os.path.join(STORE, "v8130-" + profile_name + ".xml")
    try:
        with open(profile_path, "w", encoding="utf-8") as fh:
            fh.write(xml)
        add = subprocess.run(["netsh", "wlan", "add", "profile", "filename=" + profile_path, "user=current"],
                             cwd=WEBROOT, capture_output=True, timeout=25, shell=False)
        conn = subprocess.run(["netsh", "wlan", "connect", "name=" + profile_name],
                              cwd=WEBROOT, capture_output=True, timeout=25, shell=False)
        ok = add.returncode == 0 and conn.returncode == 0
        return {"ok": ok, "ssid": ssid, "added": add.returncode == 0,
                "connected": conn.returncode == 0, "code": conn.returncode}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
    finally:
        try:
            os.remove(profile_path)
        except OSError:
            pass


def xml_escape(text):
    return (str(text).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;").replace("'", "&apos;"))


# ---------- 26330.8709: capture / AI vision / document preview ----------
AI_ALLOWED_HOSTS = ("api.openai.com", "api.anthropic.com", "api.deepseek.com", "dashscope.aliyuncs.com")
DOC_TEXT_EXT = {".csv", ".svg", ".txt", ".md"}


def capture_screen(data):
    """Real screenshot via PowerShell + .NET, saved under %TEMP%; returns a small data URL."""
    name = re.sub(r"[^A-Za-z0-9_-]", "_", str(data.get("name") or "shot"))[:40] or "shot"
    path = os.path.join(STORE, "v8709-" + name + ".png")
    ps = ("Add-Type -AssemblyName System.Windows.Forms,System.Drawing; "
          "$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; "
          "$bmp=New-Object System.Drawing.Bitmap($b.Width,$b.Height); "
          "$g=[System.Drawing.Graphics]::FromImage($bmp); "
          "$g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); "
          "$bmp.Save('" + path.replace("'", "''") + "',[System.Drawing.Imaging.ImageFormat]::Png); "
          "$g.Dispose(); $bmp.Dispose()")
    try:
        proc = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps],
                              cwd=WEBROOT, capture_output=True, timeout=30, shell=False)
        if not os.path.isfile(path):
            return {"ok": False, "error": "capture failed", "detail": proc.stderr.decode("mbcs", "replace")[:300]}
        import base64
        with open(path, "rb") as fh:
            raw = fh.read()
        data_url = "data:image/png;base64," + base64.b64encode(raw).decode("ascii")
        return {"ok": True, "name": os.path.basename(path), "path": path, "bytes": len(raw), "dataUrl": data_url}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def ai_vision(data):
    endpoint = str(data.get("endpoint") or "").strip()
    key = str(data.get("key") or "").strip()
    model = str(data.get("model") or "gpt-4o-mini").strip()
    image = str(data.get("image") or "")
    prompt = str(data.get("prompt") or "What is in this image?")[:1000]
    try:
        host = urllib.parse.urlparse(endpoint).hostname or ""
    except ValueError:
        host = ""
    if host.lower() not in AI_ALLOWED_HOSTS:
        return {"ok": False, "error": "endpoint host not allowed", "allowed": list(AI_ALLOWED_HOSTS)}
    if not key or not image.startswith("data:image/"):
        return {"ok": False, "error": "missing key or image"}
    body = json.dumps({"model": model, "messages": [{"role": "user", "content": [
        {"type": "text", "text": prompt},
        {"type": "image_url", "image_url": {"url": image[:2 * 1024 * 1024]}}]}]}).encode("utf-8")
    req = urllib.request.Request(endpoint, data=body, headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + key,
        "User-Agent": "WindowsSimulatorAI/8709"})
    try:
        with urllib.request.urlopen(req, timeout=40) as resp:
            payload = json.loads(resp.read(1024 * 1024).decode("utf-8", "replace"))
        text = payload.get("choices", [{}])[0].get("message", {}).get("content", "")
        return {"ok": True, "text": str(text)[:BRIDGE_MAX_BYTES], "model": model, "host": host}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def file_preview(data):
    raw_path = str(data.get("path") or "").strip()
    if not raw_path:
        return {"ok": False, "error": "empty path"}
    path = os.path.realpath(os.path.expanduser(raw_path))
    allowed = _bridge_roots()
    if not any(path == r or path.startswith(r + os.sep) for r in allowed):
        return {"ok": False, "error": "path outside allowed roots", "roots": allowed}
    if not os.path.isfile(path) or os.path.getsize(path) > 8 * 1024 * 1024:
        return {"ok": False, "error": "missing or too large (>8MB)"}
    ext = os.path.splitext(path)[1].lower()
    try:
        if ext in DOC_TEXT_EXT:
            with open(path, "r", encoding="utf-8", errors="replace") as fh:
                return {"ok": True, "path": path, "kind": ext[1:], "text": fh.read(200000)}
        if ext in (".docx", ".pptx", ".ppt"):
            import zipfile
            from xml.etree import ElementTree as ET
            with zipfile.ZipFile(path) as zf:
                names = [n for n in zf.namelist() if n.endswith(".xml") and
                         ("document" in n or "slide" in n or "header" in n or "footer" in n)]
                parts = []
                for n in sorted(names)[:40]:
                    try:
                        root = ET.fromstring(zf.read(n))
                        texts = [e.text or "" for e in root.iter() if e.tag.split("}")[-1] == "t"]
                        if texts:
                            parts.append("[%s]\n%s" % (n, " ".join(texts)))
                    except Exception:
                        continue
            return {"ok": True, "path": path, "kind": ext[1:], "text": "\n\n".join(parts)[:200000] or "(no text found)"}
        if ext in (".doc",):
            # Legacy binary .doc: best-effort printable-string extraction.
            with open(path, "rb") as fh:
                blob = fh.read(2 * 1024 * 1024)
            chunks = re.findall(rb"[\x20-\x7e\xa1-\xff]{6,}", blob)
            text = "\n".join(c.decode("mbcs", "replace") for c in chunks[:400])
            return {"ok": True, "path": path, "kind": "doc", "text": text[:100000] or "(no text found)"}
        return {"ok": False, "error": "unsupported preview type: " + ext}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def local_tree(data):
    roots = _bridge_roots()
    raw = str((data.get("root") or (roots[0] if roots else "")))
    root = os.path.realpath(raw)
    if root not in roots:
        return {"ok": False, "error": "root outside allowed directories", "roots": roots}
    items = []
    try:
        for name in sorted(os.listdir(root)):
            if name.startswith(".") or name in SEARCH_EXCLUDE:
                continue
            path = os.path.join(root, name)
            items.append({"name": name, "isDir": os.path.isdir(path),
                          "size": 0 if os.path.isdir(path) else os.path.getsize(path)})
    except OSError as exc:
        return {"ok": False, "error": str(exc), "roots": roots}
    return {"ok": True, "root": root, "items": items[:400], "roots": roots}


def local_search(data):
    roots = _bridge_roots()
    raw = str((data.get("root") or (roots[0] if roots else "")))
    root = os.path.realpath(raw)
    if root not in roots:
        return {"ok": False, "error": "root outside allowed directories", "roots": roots}
    q = str(data.get("q") or "").strip().lower()
    mode = str(data.get("mode") or "name")
    if not q:
        return {"ok": False, "error": "empty query"}
    hits, scanned = [], 0
    t0 = time.time()
    for base, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SEARCH_EXCLUDE and not d.startswith(".")]
        for name in files:
            scanned += 1
            if scanned > 6000:
                break
            path = os.path.join(base, name)
            matched = q in name.lower()
            preview = ""
            if not matched and mode == "content" and os.path.splitext(name)[1].lower() in SEARCH_TEXT_EXT:
                try:
                    if os.path.getsize(path) <= 256 * 1024:
                        with open(path, "r", encoding="utf-8", errors="replace") as fh:
                            text = fh.read()
                        idx = text.lower().find(q)
                        if idx >= 0:
                            matched = True
                            preview = text[max(0, idx - 60):idx + 120].replace("\n", " ")
                except OSError:
                    pass
            if matched:
                hits.append({"name": name, "path": path,
                             "size": os.path.getsize(path), "preview": preview})
                if len(hits) >= 60:
                    break
        if len(hits) >= 60 or scanned > 6000:
            break
    return {"ok": True, "root": root, "q": q, "mode": mode,
            "scanned": scanned, "count": len(hits), "hits": hits,
            "ms": round((time.time() - t0) * 1000, 1)}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".json": "application/json; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass

    def _json(self, obj, code=200):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        if url.path == "/api/list":
            files = []
            for name in sorted(os.listdir(STORE)):
                path = os.path.join(STORE, name)
                if os.path.isfile(path):
                    files.append({"name": name, "size": os.path.getsize(path)})
            self._json({"dir": STORE, "files": files})
            return
        if url.path == "/api/load":
            query = urllib.parse.parse_qs(url.query)
            name = safe_name((query.get("name") or [""])[0])
            path = os.path.join(STORE, name)
            if not os.path.isfile(path):
                self._json({"ok": False, "error": "not found", "name": name}, 404)
                return
            with open(path, "r", encoding="utf-8", errors="replace") as fh:
                content = fh.read()
            self._json({"ok": True, "name": name, "content": content, "dir": STORE})
            return
        if url.path == "/api/bridge/status":
            self._json(bridge_status())
            return
        if url.path == "/api/bridge/roots":
            self._json({"ok": True, "roots": _bridge_roots()})
            return
        if url.path == "/api/local/commands":
            self._json({"ok": True, "commands": sorted(LOCAL_COMMANDS),
                        "hosts": sorted(BRIDGE_ALLOWED_HOSTS)})
            return
        if url.path == "/api/wifi/list":
            self._json(wifi_action({"action": "list"}))
            return
        if url.path == "/api/wifi/status":
            self._json(wifi_action({"action": "status"}))
            return
        if url.path == "/api/net/mode":
            self._json({"ok": True, "mode": net_mode_get(), "allowed": list(NET_MODES)})
            return
        return super().do_GET()

    def do_POST(self):
        url = urllib.parse.urlparse(self.path)
        if url.path in ("/api/mail/send", "/api/mail/test", "/api/mail/inbox"):
            length = int(self.headers.get("Content-Length") or 0)
            if length > MAX_CONTENT:
                self._json({"ok": False, "error": "too large"}, 413)
                return
            try:
                data = json.loads(self.rfile.read(length) or b"{}")
            except Exception:
                self._json({"ok": False, "error": "bad json"}, 400)
                return
            if not isinstance(data, dict):
                self._json({"ok": False, "error": "bad json"}, 400)
                return
            if url.path == "/api/mail/send":
                self._json(mail_send(data))
            elif url.path == "/api/mail/test":
                self._json(mail_test(data))
            else:
                self._json(mail_inbox(data))
            return
        if url.path in ("/api/bridge/request", "/api/local/run",
                        "/api/local/search", "/api/local/tree",
                        "/api/wifi/connect", "/api/wifi/disconnect", "/api/net/mode",
                        "/api/capture/screen", "/api/ai/vision", "/api/file/preview"):
            length = int(self.headers.get("Content-Length") or 0)
            if length > MAX_CONTENT:
                self._json({"ok": False, "error": "too large"}, 413)
                return
            try:
                data = json.loads(self.rfile.read(length) or b"{}")
            except Exception:
                self._json({"ok": False, "error": "bad json"}, 400)
                return
            if not isinstance(data, dict):
                self._json({"ok": False, "error": "bad json"}, 400)
                return
            if url.path == "/api/bridge/request":
                result = bridge_request(data)
            elif url.path == "/api/local/run":
                result = local_run(data)
            elif url.path == "/api/local/search":
                result = local_search(data)
            elif url.path == "/api/local/tree":
                result = local_tree(data)
            elif url.path == "/api/wifi/connect":
                result = wifi_action(dict(data, action="connect"))
            elif url.path == "/api/wifi/disconnect":
                result = wifi_action({"action": "disconnect"})
            elif url.path == "/api/net/mode":
                data.setdefault("mode", net_mode_get())
                result = net_mode_set(data.get("mode"))
            elif url.path == "/api/capture/screen":
                result = capture_screen(data)
            elif url.path == "/api/ai/vision":
                result = ai_vision(data)
            else:
                result = file_preview(data)
            self._json(result)
            return
        if url.path != "/api/save":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length") or 0)
        try:
            data = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            self._json({"ok": False, "error": "bad json"}, 400)
            return
        name = safe_name(data.get("name"))
        content = data.get("content")
        if not isinstance(content, str):
            content = json.dumps(content, ensure_ascii=False, indent=2)
        if len(content.encode("utf-8")) > MAX_CONTENT:
            self._json({"ok": False, "error": "too large"}, 413)
            return
        path = os.path.join(STORE, name)
        try:
            with open(path, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(content)
        except OSError as exc:
            self._json({"ok": False, "error": str(exc)}, 500)
            return
        size = len(content.encode("utf-8"))
        print(f"[temp] {path}  {size} bytes")
        self._json({"ok": True, "name": name, "path": path, "dir": STORE, "bytes": size})


with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
    url = f"http://127.0.0.1:{PORT}/index.html"
    print(f"Windows 11 Setup Simulator 36.0.26330.8130 已启动：{url}")
    print(f"Temp 目录：{STORE}")
    print("按 Ctrl+C 停止服务")
    if os.environ.get("W11SIM_NO_BROWSER") != "1":
        try:
            webbrowser.open(url)
        except Exception:
            pass
    httpd.serve_forever()
