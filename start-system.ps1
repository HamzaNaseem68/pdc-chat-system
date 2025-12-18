# Start Translation Service
Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd 'server/translation-service'; npm start"

# Start Audio Service
Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd 'server/audio-service'; npm start"

# Start API Gateway
Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd 'server/gateway'; npm start"

# Start Client (assumes npm install is done)
Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "cd 'client'; npm run dev"

Write-Host "All services started in separate windows."
