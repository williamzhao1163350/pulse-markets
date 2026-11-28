# Pulse 行情工作台

基于 OKX 公开行情的浏览器工作台，支持现货和永续产品、趋势通道、EMA 和波段副图。

在仓库根目录运行 `python3 -m http.server 8080 --directory dist`，打开 http://localhost:8080/ 。无需 API 密钥。实时数据依赖浏览器访问 OKX，断开时界面会标记历史快照。

`research/` 包含历史数据和回测脚本。TradingView 截图对照中的指标为独立重制。
