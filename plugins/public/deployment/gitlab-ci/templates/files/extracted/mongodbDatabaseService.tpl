
  services:
    - name: mongo:7
      alias: mongodb
  variables:
    DATABASE_URL: "mongodb://mongodb:27017/test"
