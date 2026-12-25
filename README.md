# Multiplayer Drawing and Guessing Game

A real-time multiplayer drawing and guessing game inspired by Skribbl.io. Players can create or join rooms, draw words on a shared canvas, chat, and compete through points.

## Live Application

**Frontend:** https://skribbl-clone-frontend-6rxb.onrender.com

**Backend:** https://skribbl-clone-backend-h9rf.onrender.com

## About the Project

This project is a full-stack multiplayer drawing and guessing game. Multiple players can join a room and participate in drawing and guessing rounds.

One player draws a selected word while other players try to guess it through the chat. The game uses Socket.IO to communicate between players in real time.

## Features

- Create and join multiplayer rooms.
- Public and private room options.
- Lobby with player list.
- Ready-up system.
- Host-controlled game start.
- Real-time drawing synchronization.
- Word selection for the drawer.
- Chat and word guessing.
- Player scoring and leaderboard.
- Drawing canvas with drawing tools.
- Game timer and hints.

*Note: Verify each feature on the deployed application before submitting the project.*

## Technologies Used

### Frontend
- React.js
- TypeScript
- Vite
- CSS
- Socket.IO Client
- Lucide React

### Backend
- Node.js
- Express.js
- Socket.IO

### Concepts
- WebSockets
- HTML Canvas
- Real-time communication
- Client-server architecture

## How the Game Works

1. A player creates a room or joins an existing room.
2. Other players join using the room code.
3. Players become ready in the lobby.
4. The host starts the game.
5. One player gets the drawing turn.
6. The drawer selects a word.
7. Other players see the drawing in real time.
8. Players submit their guesses through chat.
9. Correct guesses earn points.
10. Turns rotate between players.
11. The game displays the scores and winner at the end.

## Project Architecture

### Frontend
The React frontend handles the user interface, room creation, player lobby, game screen, chat, and leaderboard.

### Drawing Canvas
The canvas handles drawing interactions and displays drawing updates received from the backend.

### Backend
The Node.js and Express backend manages rooms, players, game events, and real-time communication through Socket.IO.

## Project Structure

```text
skribbl-clone/
│
├── client/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── DrawingCanvas.tsx
│   │   └── main.tsx
│   └── package.json
│
├── server/
│   ├── index.ts
│   └── package.json
│
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/pratikshamishra466-sys/skribbl-clone.git
cd skribbl-clone
```

### 2. Start the Backend

```bash
cd server
npm install
npm run dev
```

Backend runs locally at:

```text
http://localhost:5000
```

### 3. Start the Frontend

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Frontend runs locally at:

```text
http://localhost:5173
```

## Deployment

The application is deployed using Render.

- **Frontend:** Render Static Site
- **Backend:** Render Web Service

Live application:

https://skribbl-clone-frontend-6rxb.onrender.com

## Learning Outcomes

Through this project, I learned:

- Building a full-stack web application.
- Developing frontend interfaces using React and TypeScript.
- Creating backend APIs using Node.js and Express.
- Implementing real-time communication using Socket.IO.
- Working with HTML Canvas for drawing functionality.
- Connecting frontend and backend.
- Deploying a full-stack application.

## Developed By

**Pratiksha Mishra**

GitHub: https://github.com/pratikshamishra466-sys