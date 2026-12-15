@echo off
if not "%~1"=="" (echo Usage: Play.cmd & exit /b 1)
start "" "%~dp0docs\index.html"
