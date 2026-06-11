
      - name: Run Database Migrations
        run: npx prisma migrate deploy
        env:
          DATABASE_URL: mongodb://localhost:27017/test
