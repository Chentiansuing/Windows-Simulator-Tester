# -*- coding: utf-8 -*-
"""Tester 26341.9263 - 11-language patch (Fault Injection Edition)."""
import io
import json
import os

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'outputs', 'web', 'locales')

# (English, zh-CN) pairs. Other languages fall back to English, as in earlier stages.
PAIRS = {
    'app_faultlab9263': ('Fault Lab', '故障实验室'),
    'app_knownissues9263': ('Known Issues', '已知问题'),
    'app_diagnostics9263': ('Diagnostics', '诊断中心'),
    'v9263_hub_sub': ('Deliberately injected faults, a full issue ledger and real diagnostics — built for feedback drills.', '故意注入的故障、完整病历与真诊断——专为反馈演练而生。'),
    'v9263_demo_note': ('Demo faults: interface simulation only, never a real hang and never touches the real system. Every fault has a recovery button and auto-expires shortly.', '演示故障：仅模拟界面表现，不会卡死浏览器，也不会访问真实系统。每项故障都有恢复入口，并在短时间内自动恢复。'),
    'v9263_recover_all': ('Recover system', '恢复系统'),
    'v9263_recover': ('Recover', '恢复'),
    'v9263_inject': ('Inject', '注入'),
    'v9263_active': ('Active faults', '当前故障'),
    'v9263_none': ('(System healthy — no active faults)', '（系统正常，没有激活的故障）'),
    'v9263_chaos': ('Chaos mode', '混沌模式'),
    'v9263_chaos_on': ('Chaos mode ON', '混沌模式已开启'),
    'v9263_chaos_off': ('Chaos mode OFF', '混沌模式已关闭'),
    'v9263_auto': ('Auto-recovery countdown', '自动恢复倒计时'),
    'v9263_auto_note': ('Auto-recovers in {n}s', '将在 {n} 秒后自动恢复'),
    'v9263_sev': ('Severity', '严重级别'),
    'v9263_status': ('Status', '状态'),
    'v9263_repro': ('Reproduction', '复现步骤'),
    'v9263_ack': ('Mark as read', '标记已阅'),
    'v9263_acked': ('Read', '已阅'),
    'v9263_scan': ('Scan now', '立即扫描'),
    'v9263_scan_run': ('Re-scan', '重新扫描'),
    'v9263_history': ('Scan history', '扫描历史'),
    'v9263_report': ('Diagnostic report', '诊断报告'),
    'v9263_export': ('Export JSON', '导出 JSON'),
    'v9263_live': ('Live data', '实时数据'),
    'v9263_audit': ('Audit snapshot', '审计快照'),
    'v9263_findings': ('Findings', '检测到的异常'),
    'v9263_clean': ('No anomalies detected', '未发现异常'),
    'v9263_freeze': ('Interface hang', '界面卡死'),
    'v9263_freeze_d': ('Shows a "Not Responding" overlay and busy cursor; force-close to recover.', '显示"无响应"遮罩与忙碌光标，可强制结束恢复。'),
    'v9263_crash': ('System crash', '系统崩溃'),
    'v9263_crash_d': ('Simulated BSOD with a stop code; restart to recover.', '模拟蓝屏（BSOD）与停止代码，可重启恢复。'),
    'v9263_dll': ('Missing DLL', '找不到 DLL'),
    'v9263_dll_d': ('A "missing .dll" startup popup; retry or cancel it.', '弹出"丢失 .dll"启动错误，可重试或取消。'),
    'v9263_missing': ('Missing critical file', '找不到关键文件'),
    'v9263_missing_d': ('Simulates a critical system file missing at boot.', '模拟启动时的关键系统文件缺失错误。'),
    'v9263_artifacts': ('Screen artifacts', '花屏'),
    'v9263_artifacts_d': ('Random colour blocks, colour shift and noise overlay.', '随机色块、色彩偏移与噪点覆盖。'),
    'v9263_tearing': ('Screen tearing', '画面撕裂'),
    'v9263_tearing_d': ('Horizontal bands shift and scroll, simulating refresh desync.', '横向条带错位滚动，模拟刷新率不同步。'),
    'wn9263_title': ('Tester 26341.9263 — Fault Injection Edition', 'Tester 26341.9263 — 故障注入版'),
    'wn_desc9263': ("A deliberately broken tester build with a fault lab, a full known-issues ledger and a real diagnostics center — for feedback and QA drills.", '故意"弄坏"的测试版：故障实验室、完整已知问题病历与真诊断中心——专为反馈与 QA 演练打造。'),
    'wn_v9263': ('FAULT LAB · KNOWN ISSUES · DIAGNOSTICS', '故障实验室 · 已知问题 · 诊断中心'),
    'wn9263_fault': ('Fault Lab', '故障实验室'),
    'wn9263_fault_d': ('Inject freeze, BSOD crash, missing DLL, missing critical file, artifacts and screen tearing. All simulated, one-click recoverable and auto-expiring.', '注入卡死、蓝屏、找不到 DLL、找不到关键文件、花屏与画面撕裂。全部为模拟、可一键恢复并自动过期。'),
    'wn9263_issue': ('Known Issues', '已知问题'),
    'wn9263_issue_d': ("A full ledger of every injected fault with severity, status and reproduction steps — the same list appears here in What's New.", '完整病历：每项注入故障的严重级别、状态与复现步骤——更新说明里也能看到同一份清单。'),
    'wn9263_diag': ('Diagnostics', '诊断中心'),
    'wn9263_diag_d': ('Scan for active faults, keep scan history, read live CPU stats and export a report. A real tool inside a broken build.', '扫描当前故障、保留扫描历史、读取真 CPU 数据并导出报告——坏版本里的真工具。'),
    'wn9263_honest': ('Honest identity', '如实标注'),
    'wn9263_honest_d': ("Badges, BUILD_INFO, What's New and the local server all report the real 26341.9263 build. Earlier releases remain available.", '徽标、BUILD_INFO、更新说明与本地服务器均显示真实的 26341.9263，所有旧版本功能仍在。'),
    'wn9263_ki': ('Known issues (intentional)', '已知问题（故意注入）'),
    'wn9263_ki_note': ('These faults are injected on purpose for QA drills. None damage the real system; all recover automatically.', '这些故障是为 QA 演练故意注入的，不会损坏真实系统，且都会自动恢复。'),
    'wn9263_ki01': ('Freeze with a "Not Responding" overlay; click recover or wait for auto-recovery.', '界面冻结并显示"无响应"，点恢复或等待自动恢复。'),
    'wn9263_ki02': ('Simulated BSOD with stop codes such as DRIVER_IRQL_NOT_LESS_OR_EQUAL.', '模拟蓝屏与停止代码（DRIVER_IRQL_NOT_LESS_OR_EQUAL 等）。'),
    'wn9263_ki03': ('Startup reports "missing msvcp140.dll / vcruntime140.dll"; retry or cancel.', '启动时报"丢失 msvcp140.dll / vcruntime140.dll"，可重试或取消。'),
    'wn9263_ki04': ('Boot error for missing bootmgr / system configuration hive.', 'bootmgr / system 配置单元缺失的启动错误。'),
    'wn9263_ki05': ('Random colour blocks, noise and colour-shift overlay.', '随机色块、噪点与色彩偏移覆盖层。'),
    'wn9263_ki06': ('Horizontal bands shift and scroll, simulating refresh desync.', '横向条带错位滚动，模拟刷新率不同步。'),
    'welcome_body_9263': ('Setup is complete. Windows Simulator Tester 26341.9263 adds a fault lab, a known-issues ledger and a diagnostics center. Injected faults are simulations and recover automatically.', '安装已完成。Windows Simulator Tester 26341.9263 加入故障实验室、已知问题病历与诊断中心。注入的故障均为模拟，且会自动恢复。'),
    'c4_g_super9263': ('9263: fault lab', '9263：故障实验室'),
}

EN = {k: v[0] for k, v in PAIRS.items()}
ZH = {k: v[1] for k, v in PAIRS.items()}
KEY_LIST = sorted(EN.keys())

KEYS = {}
for code in ('zh-CN', 'zh-TW', 'zh-HK', 'en-US', 'en-GB', 'de-DE', 'es-ES', 'fr-FR', 'ja-JP', 'ko-KR', 'pt-BR'):
    KEYS[code] = dict(ZH) if code in ('zh-CN', 'zh-TW', 'zh-HK') else dict(EN)

assert set(EN.keys()) == set(ZH.keys()), 'EN/ZH mismatch'
assert all(set(v.keys()) == set(KEY_LIST) for v in KEYS.values()), '9263 locale key sets differ'


def apply():
    for code, data in KEYS.items():
        p = os.path.join(BASE, code + '.json')
        if not os.path.isfile(p):
            continue
        with io.open(p, 'r', encoding='utf-8') as f:
            cur = json.load(f)
        cur.update(data)
        with io.open(p, 'w', encoding='utf-8') as f:
            f.write(json.dumps(cur, ensure_ascii=False, indent=2))
        print(code, len(cur))


if __name__ == '__main__':
    apply()
