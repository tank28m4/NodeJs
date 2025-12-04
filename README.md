How to run:

1. Setup database

cd backend
cp env.rename .env
(edit .env with your PostgreSQL credentials)

2. Run backend

cd backend
npm install
npm run db:create
npm run db:migrate
npm start

3. Run frontend (in another terminal)

cd frontend
npm install
npm run dev

Open browser at localhost:5173

Available database commands:
npm run db:create - create database
npm run db:migrate - run migrations
npm run db:migrate:undo - revert last migration
npm run db:reset - drop, create and migrate database