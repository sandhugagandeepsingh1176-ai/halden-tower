@echo off
rem Opens Halden Tower in your browser from a local web server.
cd /d "%~dp0"
start "" http://localhost:5173/index.html
where python >nul 2>nul && (python serve.py & goto :eof)
where py >nul 2>nul && (py serve.py & goto :eof)
npx --yes http-server -p 5173 -c-1
