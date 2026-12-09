#!/usr/bin/env python3
"""Package a validated local fishing build without flashing or publishing."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import zipfile


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path)
    parser.add_argument('--firmware-sha', help='Select a previously verified firmware archive')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    dest = args.destination.resolve()
    full = (root / 'build/firmware' / args.firmware_sha / 'FoloToy-AI-Passport-full.bin'
            if args.firmware_sha else root / 'build/FoloToy-AI-Passport-full.bin')
    digest = sha(full)
    if args.firmware_sha:
        assert args.firmware_sha == digest
    archive = root / 'build/firmware' / digest
    manifest = json.loads((archive / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['full_bin_sha256'] == digest
    log = (root / 'build/fishing-validation.log').read_text(encoding='utf-8', errors='replace')
    static = (root / 'build/fishing-static-marine.log').read_text(encoding='utf-8', errors='replace')
    assert log.rstrip().endswith('Firmware build: PASS')
    assert static.rstrip().endswith('Host tests: PASS')
    qa = json.loads((root / 'build/fishing-marine-browser.json').read_text(encoding='utf-8'))
    assert qa['outcome']['phase'] == 'caught' and not qa['errors']
    html_digest = sha(root / 'build/lakeside-pc/Lakeside.html')
    assert qa['htmlSha256'] == html_digest, 'Browser acceptance belongs to another HTML build'
    assert sha(root / 'build/lakeside-pc/听潮-深蓝之约.html') == html_digest
    view = json.loads((root / 'build/fishing-view.json').read_text(encoding='utf-8'))
    assert view['htmlSha256'] == html_digest and len(view['results']) == 48
    framing = json.loads((root / 'build/fishing-framing-sea60.json').read_text(encoding='utf-8'))
    assert framing['htmlSha256'] == html_digest and not framing['errors']
    assert len(framing['poses']) == 216 and len(framing['flights']) == 36 and len(framing['scenes']) == 3
    assert all(row['preservedCastRipple'] for row in framing['waveContacts'])
    assert all(row['droplets'] > 0 for row in framing['waveContacts'] if row['location'] != 'harbor')
    boat = json.loads((root / 'build/fishing-boat62.json').read_text(encoding='utf-8'))
    assert boat['htmlSha256'] == html_digest and boat['insideDeck'] and boat['outsideHull']
    assert max(abs(a - b) for a, b in zip(boat['deckWithMask'], boat['deckWithoutMask'])) > 16
    extra=json.loads((root/'build/fishing-locations-lures-audio.json').read_text(encoding='utf-8'))
    assert extra['htmlSha256']==html_digest and not extra['errors']
    assert len(extra['scenes'])==3 and len(extra['lures'])==5 and len(extra['audio']['buffers'])==6
    assert extra['locationIds']==['shore','harbor','offshore'] and extra['methods']==['float','lure']
    assert extra['inputModes']==['keyboard','motion']
    assert sorted(extra['fishIds'])==sorted(asset['id'] for asset in qa['assets'])
    activation=json.loads((root/'build/fishing-audio-activation.json').read_text(encoding='utf-8'))
    assert activation['htmlSha256']==html_digest and not activation['errors']
    assert all(activation[key] for key in ['firstClick','resumeClick','resumeKey','mute','unmute'])
    drag_audio=json.loads((root/'build/fishing-drag-audio.json').read_text(encoding='utf-8'))
    assert drag_audio['htmlSha256']==html_digest and not drag_audio['errors'] and drag_audio['ratio']>=7 and drag_audio['drag']['rms']>=.08
    assert drag_audio['maxVolume']['peak']<1 and drag_audio['drag']['stopped']
    rod=json.loads((root/'build/fishing-rod-bend.json').read_text(encoding='utf-8'))
    assert rod['htmlSha256']==html_digest and not rod['errors'] and len(rod['cases'])==16
    assert all(r['rodOnScreen'] and r['tipLineDegrees'] < .5 for r in rod['cases'] if r.get('lift', -1) >= .5)
    assert all(r['lowerBlankDegrees'] >= 6.5 for r in rod['cases'] if r.get('lift', -1) >= .5)
    grip=json.loads((root/'build/fishing-grip.json').read_text(encoding='utf-8'))
    assert grip['htmlSha256']==html_digest and len(grip['cases'])==50 and not grip['errors']
    immersive=json.loads((root/'build/fishing-immersive-ui.json').read_text(encoding='utf-8'))
    assert immersive['htmlSha256']==html_digest and not immersive['errors'] and immersive['dragAudition'] and immersive['consistentTakePrompt']
    assert len(immersive['catchRows']) == 3 and immersive['catchRows'][0][0] == immersive['catchRows'][2][0]
    assert len(immersive['catchSummary']) == 3
    balance=json.loads((root/'build/fishing-line-balance.json').read_text(encoding='utf-8'))
    assert balance['modelSha256']==sha(root/'pc/fishing/model.js')
    assert balance['newNormal']['cuts']<balance['oldNormal']['cuts'] and balance['newHardJerk']['cuts']>balance['newNormal']['cuts']
    device_acceptance=json.loads((root/'build/fishing-device-long-press50.json').read_text(encoding='utf-8'))
    for device in ['DF86','DEFE']:
        entry=device_acceptance[device]
        assert entry['firmwareSha256']==digest
        check=entry['summary']
        assert check['valid']==check['frames'] and check['lastReady'] and check['released']
        assert check['longestHoldSeconds']>=1.8 and check['calibrationDropsWhileHeld']==0
        assert 'Hash of data verified.' in (root/('build/fishing-device-'+device+'-0.1.2-final-flash.log')).read_text(encoding='utf-8',errors='replace')
    sizes=json.loads((root/'build/fishing-fish-size.json').read_text(encoding='utf-8'))
    assert sizes['htmlSha256']==html_digest and len(sizes['cases'])==9 and not sizes['errors']
    hook=json.loads((root/'build/fishing-hook62.json').read_text(encoding='utf-8'))
    assert hook['htmlSha256']==html_digest and len(hook['results'])==96 and not hook['errors']
    assert all(r['lipError'] is not None and r['lipError'] < .002 and r['exposedTip'] > .001 and r['insidePoint'] < -.001 and r['lineError'] < 1e-5 for r in hook['results'])
    assert len(hook['water']) == 12 and all(r['minClearance'] > .08 for r in hook['water'])
    tide=json.loads((root/'build/fishing-tide-cast.json').read_text(encoding='utf-8'))
    assert tide['htmlSha256']==html_digest and not tide['errors'] and len(tide['floats'])==18 and tide['tide']['pausedStopped']
    font_coverage=json.loads((root/'build/fishing-ui-font-coverage.json').read_text(encoding='utf-8-sig'))
    assert all(not entry['missing'] for entry in font_coverage)
    assert len(qa['assets'])==32
    for name, entry in manifest['files'].items():
        assert sha(archive / name) == entry['sha256'], name
    dest.mkdir(parents=True, exist_ok=True)
    for name in ['听潮-深蓝之约.html', '打开游戏.cmd']:
        shutil.copy2(root / 'build/lakeside-pc' / name, dest / name)
    fw = dest / '手柄固件'
    fw.mkdir(exist_ok=True)
    shutil.copy2(full, fw / 'Lakeside-Passport-full-0x0.bin')
    shutil.copy2(archive / 'manifest.json', fw / 'firmware-manifest.json')
    for src, name in [('fishing-marine-final.png', '电脑海钓预览.png'),
                      ('fishing-marine-catch.png', '实际钓获预览.png'),
                      ('female-reel-closeup.png', '纺车轮近景.png'),
                      ('female-reel-raised.png', '扬竿构图预览.png'),
                      ('abo-model-preview.png', '阿波漂模型近景.png'),
                      ('fishing-preview/screens.png', '手柄界面预览.png'),
                      ('fishing-validation.log', '完整验证日志.txt'),
                      ('fishing-static-marine.log', '海钓最终回归日志.txt'),
                      ('fishing-marine-browser.json', '浏览器测试记录.json')]:
        shutil.copy2(root / 'build' / src, dest / name)
    shutil.copy2(root / 'build/fishing-view.json', dest / '广角鱼轮构图检查.json')
    shutil.copy2(root / 'build/fishing-framing-sea60.json', dest / '三处海况和浮漂取景检查.json')
    shutil.copy2(root / 'build/fishing-boat62.json', dest / '随浪摇晃和船内水面遮挡检查.json')
    shutil.copy2(root / 'build/fishing-catch-board62.png', dest / '本局鱼获看板预览.png')
    shutil.copy2(root / 'build/fishing-hook62.json', dest / '鱼嘴挂点与钩眼接线检查.json')
    shutil.copy2(root / 'build/fishing-hook62.png', dest / '鱼嘴和鱼钩近景.png')
    shutil.copy2(root / 'build/fishing-catch-clearance63.png', dest / '外海大鱼离水预览.png')
    for site, label in [('shore', '清透礁岸'), ('harbor', '暮色港湾'), ('offshore', '长涌外海')]:
        shutil.copy2(root / f'build/fishing-sea60-{site}.png', dest / f'{label}.png')
    shutil.copy2(root / 'build/fishing-high-lift-float60.png', dest / '高扬竿与阿波同屏.png')
    for name in ['harbor','offshore']:
        shutil.copy2(root / ('build/fishing-scene-'+name+'.png'),dest / ('钓点-'+name+'.png'))
    shutil.copy2(root/'build/fishing-locations-lures-audio.json',dest/'场景路亚声音检查.json')
    shutil.copy2(root/'build/fishing-audio-audition.wav',dest/'混音试听.wav')
    shutil.copy2(root/'build/fishing-audio-activation.json',dest/'声音启动与静音检查.json')
    shutil.copy2(root/'build/fishing-drag-audio.json',dest/'卸力响度与连续播放检查.json')
    shutil.copy2(root/'build/fishing-grip.json',dest/'高扬竿手掌遮挡与握柄检查.json')
    shutil.copy2(root/'build/fishing-high-grip.png',dest/'最高扬竿握柄预览.png')
    shutil.copy2(root/'build/model-before51.js',dest/'旧版0.5.0断线对照模型.js')
    shutil.copy2(root/'build/fishing-rod-bend.json',dest/'受力竿尖角度与竿长检查.json')
    shutil.copy2(root/'build/fishing-rod-loaded.png',dest/'模拟持续出线弯竿预览.png')
    shutil.copy2(root/'build/fishing-tide-cast.json',dest/'蓄力抛竿与潮汐检查.json')
    for level in ['high','low']:
        shutil.copy2(root/('build/fishing-tide-'+level+'.png'),dest/('潮汐-'+level+'.png'))
    shutil.copy2(root/'build/fishing-fish-size.json',dest/'鱼体体重与画面占比检查.json')
    shutil.copy2(root/'build/fishing-large-catch.png',dest/'大鱼钓获体型预览.png')
    shutil.copy2(root/'build/fishing-line-balance.json',dest/'鱼线容错与猛抽断线对照.json')
    shutil.copy2(root/'build/fishing-immersive-ui.json',dest/'沉浸界面与卸力试听检查.json')
    shutil.copy2(root/'build/fishing-immersive47.png',dest/'听潮-沉浸界面预览.png')
    shutil.copy2(root/'build/fishing-ui-font-coverage.json',dest/'电脑中文字体覆盖检查.json')
    if (root/'build/fishing-live-calibration44.json').exists():
        shutil.copy2(root/'build/fishing-live-calibration44.json',dest/'历史双机实时传感器检查.json')
        shutil.copy2(root/'build/fishing-calibration44-replay.json',dest/'实际握姿数据回放检查.json')
    for device in ['DF86','DEFE']:
        shutil.copy2(root/('build/fishing-'+device+'-0.1.1-sensor.json'),dest/('实机静止校准-'+device+'.json'))
    shutil.copy2(root/'build/fishing-reel-zero50.json',dest/'本轮DEFE原始传感器采样.json')
    shutil.copy2(root/'build/fishing-rod-zero50.json',dest/'静止噪声问题原始采样.json')
    shutil.copy2(root/'build/fishing-zero-noise-replay50.json',dest/'静止噪声回放检查.json')
    shutil.copy2(root/'build/fishing-device-long-press50.json',dest/'最终固件双机长按与校准实测.json')
    shutil.copy2(root/'build/fishing-native-calibration50.txt',dest/'新版游戏现场校准确认.txt')
    for device in ['DF86','DEFE']:
        shutil.copy2(root/('build/fishing-device-'+device+'-0.1.2-final-flash.log'),dest/('最终固件刷写-'+device+'.log'))
    guide = f'''听潮 · 深蓝之约 0.7.5（双Passport钓鱼，手柄固件0.1.2-fishing）

双击打开游戏.cmd，Windows Edge/Chrome离线运行。
默认沉浸界面隐藏两侧仪表、转速/速比及长篇提示，只保留必要状态、张力和余线；「参数」可展开详细信息。
左上角「本局鱼获」显示总尾数和最近一尾，展开可查每尾的品种及重量。
刚钓获时，鱼种和重量在画面上方中央并排展示。
鱼钩按每种鱼的唇缘和嘴角选挂点，钩尖从嘴内穿向外侧，鱼线接钩眼。从中钩到钓获沿用同一位置，鱼尾随浪保持在水面上方。
「装备」保留连接、校准与手法说明，并提供浪声和四秒连续卸力试听。卸力前景比0.4.6约提高3dB，并有峰值保护。
电脑游戏更名，工卡广播仍为Lakeside-XXXX，已保存绑定及握姿兼容；本轮不改动或刷写工卡固件。
键鼠：长按Enter蓄力、松开抛竿，空格扬竿，R或滚轮摇轮，P暂停。
双机：右手工卡确认键长按蓄力、松开抛竿，1.8秒满力，按住不自动抛出；阿波14—36米。
默认自由摇轮，每圈为旧版两倍收线，无需同时扬竿；装备台可切回旧方案。
体重和鱼种决定耐力，小鱼更早疲劳，大鱼能多段发力；黑漂及时打口约70%挂钩，仍需在窗口内扬竿。
当条实际重量影响拉力、出线量和模型大小。9kg起的鱼保留多次冲刺，按鱼种随机1—2、3—4或6—10秒发力。
粗段小幅承力，中段到前段渐进压弯。固定广角覆盖抬竿过程，持续出线时竿尖顺着鱼线方向。
线强度保持96游戏单位。10kg起的大鱼冲刺出线时，持续约0.9秒高竿或猛抽并以每秒至少2.2圈硬收，每次冲刺触发一次70%断线判定；其余操作由张力与累计损伤影响。
正常初次打口、暂停/重新校准后的握姿变化不会被当成猛抽；体感抽竿速度按传感器时间戳计算，避免蓝牙/画面帧率差异误伤。
竿长保持固定，导环与鱼线跟随弯曲方向；原握姿校准、两倍收线与70%黑漂设置保留。
卸力连续响；机械高频更清脆，背景水声临时降低，默认混音RMS约为普通背景的{drag_audio['ratio']:.1f}倍。
落水后首次试饵及有吃口回合的首次有效吃口均在5秒内开始；有效吃口1.6—4.4秒，并留0.55秒补扬竿宽限。
仍有假口、随机试饵与鱼离开；不是每次看见漂动都必中。

两台工卡分别绑定鱼竿、摇轮。开机放桌面静置约两秒，等静止校准就绪。
鱼竿：点击①后离开鼠标，正常平握拿稳两秒自动记起点；点击②后抬高工卡前端45—70度，拿稳两秒记终点。
两姿势至少相差20度；卡片会显示当前角度差。重校失败保留上一套有效握姿。
摇轮默认手腕锥形画圈：轻转手腕，让工卡尖端画圆锥；自然转几圈自动学习。
手动采集过早点确认不会再停止采集；继续同向画圈，看到已识别后停手确认即可。
不同握持用陀螺仪周期/旋转重力两路特征适应，也保留手动校准和两种旧动作方式。
摇轮/手部在未中鱼时也跟随输入；不必等鱼上钩才看到摇轮。
原鱼竿握姿按已授权设备ID本地保存，改变主要握持方向时可重新记录。
断开或数据过期会暂停；恢复后手动继续。

32种海鱼，含海鲢、欧洲海鲈、GT等。海岛礁岸、港湾防波堤、外海船钓为海钓点。
0.7.5包含三个海钓场景、32种海鱼和两种海钓钓法。装备台提供键鼠试玩与双机连续体感。
两种钓法：阿波浮漂及路亚。五种路亚饵分别有手法提示：铁板、沉水米诺、
沉水铅笔、水面铅笔、波爬。每竿60%的鱼接近机会仍需合适手法，也会空竿。
喜欢跃水的鱼可在远处或近处多次洗鳃，刚中远处鱼的最初几秒保持在水下。线绷紧时，连续快速抽竿约两秒触发一次80%的断线判定。
阿波加大到普通距离约10CSS像素，荧光红橙顶与金色反光拉开对比。
近处浪水为主，暂停保留水声；卸力采用真实Shimano Sienna 2000录音，连续出线连续响，随速度变调。
卸力录音：HandroMyburg / Various Fishing Rod Sounds，CC BY-NC 4.0，仅非商业用途，需保留署名。
https://freesound.org/people/HandroMyburg/sounds/763511/
https://creativecommons.org/licenses/by-nc/4.0/

参照实物照片优化渐细竿坯、陶瓷导环、软木尾柄、锁紧轮座、贴合轮脚、金属侧盖、镂空线杯裙边、编织线及曲柄。
保留80度最高扬竿；50组姿态检查轮脚贴合、握点和前臂裁切，并以像素核对前手指与三维装备覆盖顺序。
长前臂素材无运行时拼接；果冻粉延长甲、小爱心和细钻主题保留。
三维纺车轮在竿下，重做弯脚、细长机身、线杯裙边/杯口/旋钮、转子和曲柄；机械展示齿比6.2:1。
手与握柄的接触采用同一张素材，拇指压住握柄，其余手指环抱。低、中和最高扬竿的握柄两端与三维竿轴、前端接缝检查通过。
左手恢复原来的两指捏姿，拇指与食指贴住三维握丸。右前臂根据素材侧边和底边轮廓平滑延伸到画框之外。
翠绿色鱼线经导线轮沟槽绕上线杯，线杯沿轴往复。49个摇柄位置检查沟槽接触、排线、换向、开环抛投和卸力独立转动通过。
线杯轴向行程缩短三分之一，转子内罩恢复原直径，只沿轴向延长，与线杯裙边在行程两端保持重叠。
仍为浏览器近似渲染；手部是生成的图像合成，并非完整3D骨骼真人手。
31种鱼采用固定版本CC0模型；海鲢是原创几何及生成贴图，不是真鱼照片/扫描件。
图形、鱼种行为和齿比是游戏表现，不能等同实景拍摄或商业鱼轮的尺寸精确复刻。

手柄固件/Lakeside-Passport-full-0x0.bin：ESP32-C3、8MB，从0x0写入。
会替换旧玩法，可能重置NVS/PHY；本包不含自动烧录，也不整片擦除。
此前按用户指示刷写两台0.1.1；分别收到290帧有效且已静止校准的数据。
实机验证对应旧构建SHA256：722207fc629eee6773cdefeb39602828941f712d73b8a9089bd7d9d014883f44。
本包为最终固件0.1.2-fishing，SHA256 {digest}。用户确认后，两台均已写入并校验通过。修复正常噪声误判及连接时长按确认键误触校零；断连后仍可长按校零。
新版锥形动作精度和完整实体双机游戏仍待实际试玩验收。
完整源码、匹配ELF/MAP/固件归档及测试记录均在包内。单次ID变化不再覆盖同一卡的有效握姿；静止判定采用100帧窗口并已回放实际噪声样本。
源码仓库：{root}；分支feature/tide-fishing，未提交、推送或发布。
详细说明docs/fishing.zh_CN.md，素材许可逐项保存在assets各来源清单。
'''
    (dest / '先读我-玩法与连接.txt').write_text(guide, encoding='utf-8')
    report = f'''听潮 · 深蓝之约 0.7.5测试记录（2026-12-09）

Build: PASS
最终固件0.1.2-fishing完整门禁构建、0x0合并镜像与调试归档验证通过，已按用户确认刷写两台并通过哈希校验。修复相邻帧正常噪声导致无法累计100帧的校零误判，以及连接时长按确认键误触校零；电脑端新增角色内重新连接、状态区分及独立校准倒计时。保留已有鱼体、拉力、竿形、潮汐及蓄力修改。
0.6.2更新水色、顺浪船身动作、船内水面遮挡、固定广角、竿身弯曲、搏鱼出线和本局鱼获，复用已验证的0.1.2固件。电脑端静态门禁与浏览器校准回归再次通过，包括暂停画面RAF仍完成倒计时，以及只重连转轮时保留鱼竿连接与姿态。
ESP-IDF：{manifest['app_descriptor']['idf_version']}，本机既有环境修改保留。
full.bin：{full.stat().st_size}字节，SHA256 {digest}
ELF SHA256：{manifest['app_elf_sha256']}
电脑HTML SHA256：{html_digest}
合并分段/分区、镜像与匹配ELF/MAP归档验证通过。

Host tests: PASS
38项游戏/协议/体感逻辑检查，保留原C/BSP/demo回归；Windows有21项平台相关跳过。
新增过早确认后继续采集/停手确认、平均握姿、重校失败保留旧映射；实际页面两秒倒计时及校准重试通过。
15个受力竿姿及4个体重竿形检查：固定竿长、握柄不弯、前半段弯曲明显大于后半段、随鱼线方向承力及平滑回弹；按真实握姿检查顺直手腕，替代旧版强制的前臂/竿尖屏幕夹角。另检查水下、跃水、钓获三种状态下1/5/25kg画面占比，共9项。
鱼线对照每组240个固定种子、22kg无跃水GT、80米起距、16秒受控过程：0.5.0普通匀收断线{balance['oldNormal']['cuts']}次，新版{balance['newNormal']['cuts']}次，锁紧泄力猛收{balance['newLocked']['cuts']}次，反复猛抽{balance['newHardJerk']['cuts']}次。
42秒长过程匀收断线由{balance["oldNormalLong"]["cuts"]}次降至{balance["newNormalLong"]["cuts"]}次，顺着冲刺放线再收为{balance["newSafeLong"]["cuts"]}次；持续快收为{balance["newFastLong"]["cuts"]}次。
这些仅说明受控场景的差异，不是所有鱼获的断线概率。普通匀收、舒缓抽收、初次打口保护，及传感器时间戳/断流不误判抽竿的回归通过。
受力预览为冻结的模拟姿态，不作为实机手势或整场帧率的证据。
包含两倍收线和旧方案、70%黑漂统计、快慢摇轮/650dps/停手/反转、侧转手腕、宽限打口、远处刚刺中保持水下及随后多次洗鳃、
概率性风险、32鱼种和5种路亚饵空竿/中鱼等。
Edge模拟双路GATT、实际页面校准、断连保护、确认键按住蓄力/松开抛出、短按/满力距离及按住不重复、
未中鱼时摇轮动画通过；模拟输入不代表无线和物理动作验收。
48个竿角/摇轮姿态、三种分辨率，鱼轮取景/遮挡/握点及前臂裁切边画外检查通过。
三处海景在三种窗口尺寸检查了216组等漂姿态与36组抛投姿态。阿波顶端与竿尖保持在框内，阿波没有被手部遮挡。黑漂仍按原逻辑入水。
外海船身连续32秒采样，并在把波峰抬过甲板的场景检查了GPU水面剔除。鱼获看板检查同种鱼不同重量逐尾列出及键盘展开。70%与80%判定分别用100个等距随机输入验证，每次冲刺或猛抽序列只判定一次。
32种鱼各检查三个独立嘴部挂点，验证96次由内向外穿唇及钩眼与线尾重合。三处钓点检查了72个大鱼钓获姿态的水面净空，另输出GT挂钩近景。
三处场景、五种路亚选择/动作/回收、32种独立模型纹理加载及键鼠完成钓获通过。
通过海岛礁岸、港湾防波堤、外海船钓切换检查，核对32种海鱼图鉴与模型，并验证阿波、路亚及五种假饵。
随机受伤为视觉效果。浏览器验证了随鱼姿向下的血迹、滴落和入水后淡化，未作液体实拍对照。
河岸是根据用户视频重建的合成画面。鲶鱼以真实照片拟合轮廓并贴图，使用Kobus Lubbe的埃及鲶实拍（CC BY-NC 4.0）。实地点位测绘、标本扫描及双工卡实际完整遛鱼仍待验收。
预热后的1440×900无头Edge约{qa['performance']['fps']:.1f}FPS，非所有电脑性能保证。
六段录音成功解码，离线PCM非静音/无削波、连续卸力循环/停手及暂停保留水声检查通过。
主观水声/机械声品质未由这些数值测试证明。
电脑界面与文案提取的中文字符在Windows宋体及微软雅黑中均通过GDI字形覆盖检查，新增标题已检查实际渲染。
沉浸界面在1440×900、1920×1080、900×650检查：默认隐藏左右大型面板、长篇指引、FPS；参数开关可恢复仪表，主要功能入口仍可访问。
等待/试饵/有效吃口提示一致，未泄露打口时间；四秒卸力试听能停止，且不推进游戏或增加出线距离。
卸力混音RMS {drag_audio['drag']['rms']:.4f}（0.4.6对照约0.0625），新增独立压缩/增益及峰值保护；环境增益保持原设置。
700组鱼种/时长采样、体重拉力差异、连续卸力、多次回力后重新冲刺及有效吃口5秒内开始回归通过。
卸力前景RMS为普通背景约{drag_audio['ratio']:.1f}倍（约{drag_audio['decibels']:.1f}dB），背景在卸力中降至18%增益。
连续9秒RMS分窗、停止淡出，以及游戏最高音量PCM峰值{drag_audio['maxVolume']['peak']:.3f}<1检查通过。
中文161字形、两字号及真实LVGL离屏渲染已通过；实体中文显示仍待目视验收。

Device tests: PASS（限定于两台刷写校验、双路BLE有效数据、静止校零及真实长按保持就绪）
最终镜像SHA256：{digest}
DF86收到{device_acceptance["DF86"]["summary"]["frames"]}帧、DEFE收到{device_acceptance["DEFE"]["summary"]["frames"]}帧，全部有效且已校零；真实长按分别{device_acceptance["DF86"]["summary"]["longestHoldSeconds"]:.3f}秒和{device_acceptance["DEFE"]["summary"]["longestHoldSeconds"]:.3f}秒，校准丢失0次。
0.5.0现场实际锥形画圈校准完成，DF86的82度握姿已恢复，双机连接后打开主画面；泄力设置保留35N。
USB串口未采到启动日志，未据此声称启动日志验收通过。
现场恢复测试：原0.1.1工卡及0.4.9页面，DEFE直接采集337帧全部有效、全部已校零；用户实际锥形画圈被识别，停手显示0.0圈/秒；DF86重新记录握姿成功。此段为首轮恢复的历史记录；最终0.1.2验收见上段及本包长按数据记录。
已完成的实体检查：两块不同ESP32-C3分别刷写且数据校验通过；
0.1.1在DEFE、DF86分别收到290帧有效且已静止校准的通知。
这些实体结果对应722207fc629eee6773cdefeb39602828941f712d73b8a9089bd7d9d014883f44构建。
本次构建门禁通过。交付继续选用两台工卡此前已刷写校验的 {digest} 归档；本轮未刷机。
真实网页中两台均显示静止就绪，曾配合用户完成右手两姿态记录。
此前独立双机复查曾遇设备不可达；0.4.4校准修复阶段同时采集，DF86收到217帧、DEFE收到184帧，全部有效且已静止校准。
DEFE取消通知时出现一次ATT 0x11资源错误，随后单机复查83帧正常、取消通知及断开成功。
两块板实际约1.075g/1.103g数据均通过新版稳定握姿记录回放。此项不等于物理扬竿和画圈验收。
旧平移画圆方案在用户真实手法下曾识别失败；现改为锥形手腕方案，
本轮已在新版游戏确认实际锥形动作校准成功；长时间精度、稳定性和主观手感仍待持续试玩。

Unverified:
长时间锥形摇轮周期精度、任意握持方向的适应边界、运动时延、实体抛竿按键、
双台长时间无线共存、掉线恢复、中文屏幕、画面/手部/鱼动作/声音主观真实感。
潮汐为12分钟降0.72游戏米的加速视觉模拟；真实感主观验收仍待用户确认。装备为依实物参考调整的三维模型，不是实物扫描或摄像机实拍。
手部为固定指姿图像合成；31个导入鱼模型及原创海鲢不是生物力学精确扫描。
海面并非完整流体求解，也不声称达到参考游戏的虚幻引擎画质或摄像机实拍。
抖音参考通过普通公开播放读取70.667秒音频信号；开头高频卸力持续数秒，据此调整连续声音及出线段。
未打包参考作品音视频；卸力采用另行署名的非商业许可实录。
'''
    (dest / '测试结果与未验证项.txt').write_text(report, encoding='utf-8')
    names = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=root).split(b'\0')
    with zipfile.ZipFile(dest / '完整项目源码.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for raw in names:
            if raw:
                name = raw.decode('utf-8')
                if (root / name).is_file():
                    z.write(root / name, 'ai-passport-fishing/' + name)
    with zipfile.ZipFile(dest / '匹配固件调试归档.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for p in archive.rglob('*'):
            if p.is_file():
                z.write(p, p.relative_to(archive))
    sums = [sha(p) + '  ' + p.relative_to(dest).as_posix() for p in sorted(dest.rglob('*')) if p.is_file() and p.name != 'SHA256SUMS']
    (dest / 'SHA256SUMS').write_text('\n'.join(sums) + '\n', encoding='utf-8')
    outer = dest.parent / (dest.name + '.zip')
    with zipfile.ZipFile(outer, 'w', zipfile.ZIP_DEFLATED) as z:
        for p in dest.rglob('*'):
            if p.is_file():
                z.write(p, dest.name + '/' + p.relative_to(dest).as_posix())
    for p in [outer, dest / '完整项目源码.zip', dest / '匹配固件调试归档.zip']:
        with zipfile.ZipFile(p) as z:
            assert z.testzip() is None
    assert sha(fw / 'Lakeside-Passport-full-0x0.bin') == digest
    print(json.dumps({'folder': str(dest), 'zip': str(outer), 'sha256': digest}, ensure_ascii=True))


if __name__ == '__main__':
    main()
