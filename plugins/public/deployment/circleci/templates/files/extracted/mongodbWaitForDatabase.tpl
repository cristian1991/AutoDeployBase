- run:
          name: Wait for MongoDB
          command: dockerize -wait tcp://localhost:27017 -timeout 1m
