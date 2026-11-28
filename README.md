# Pulse 行情工作台

基于 OKX 公开行情的浏览器工作台，支持现货和永续产品、趋势通道、EMA 和波段副图。

在仓库根目录运行 `python3 -m http.server 8080 --directory dist`，打开 http://localhost:8080/ 。无需 API 密钥。实时数据依赖浏览器访问 OKX，断开时界面会标记历史快照。

`research/` 包含历史数据和回测脚本。TradingView 截图对照中的指标为独立重制。

### 生成回测逐笔 CSV

公开仓库提供研究脚本。若要启用本地站点的逐笔下载，在仓库根目录运行以下命令（需 Python 3、Node.js、curl，并能连接 OKX）：

```sh
python3 research/history.py /tmp/pulse-history
mkdir -p /tmp/pulse-report/dist
project_dir=$(pwd)
(cd /tmp/pulse-report && node "$project_dir/research/evaluate.cjs" /tmp/pulse-history)
cp /tmp/pulse-report/dist/trades.csv dist/trades.csv
```

静态目录为 `dist/`。已有站点的私有部署标识仅保留在托管端。
