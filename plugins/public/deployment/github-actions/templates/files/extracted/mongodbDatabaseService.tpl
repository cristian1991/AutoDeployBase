
    services:
      mongodb:
        image: mongo:7
        ports:
          - 27017:27017
        options: >-
          --health-cmd "mongosh --eval 'db.runCommand(\\"ping\\").ok'"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
