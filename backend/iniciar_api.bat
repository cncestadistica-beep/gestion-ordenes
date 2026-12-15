@echo off
cd /d E:\react_projects\gestion-ordenes\backend
E:\react_projects\gestion-ordenes\backend\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8010 >> api_gestion.log 2>&1
