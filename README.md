# Livestock Care
Needs Node 18+ and MongoDB running locally (or put an Atlas URI in backend/.env).

Terminal 1: `cd backend && npm install && npm start`
Terminal 2: `cd frontend && npm install && npm run dev`, then open http://localhost:5173

Demo logins (password `Demo@1234`): farmer@demo.com, admin@demo.com (Admin tab).
The demo OTP shows on the farmer's Complaints screen. Refresh by switching tabs.
Before deploying: set JWT_SECRET, change demo passwords, and add an SMS provider.
