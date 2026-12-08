@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动「冬日折纸贺卡 · 湖上花火与极光树」本地服务...
echo 预览地址: http://127.0.0.1:8788/
echo 关闭本窗口即可停止本地服务。
start "" "http://127.0.0.1:8788/"
node scripts/preview.mjs 8788
pause
