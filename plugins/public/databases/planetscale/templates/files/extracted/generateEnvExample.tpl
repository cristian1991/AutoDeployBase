# PlanetScale Database Configuration
# Get these values from your PlanetScale dashboard

# Connection string (recommended)
DATABASE_URL="mysql://username:password@aws.connect.psdb.cloud/database-name?ssl={\\"rejectUnauthorized\\":true}"

# Or use individual credentials
# DATABASE_HOST=aws.connect.psdb.cloud
# DATABASE_USERNAME=your-username
# DATABASE_PASSWORD=your-password
# DATABASE_NAME=your-database

# Notes:
# - PlanetScale uses MySQL-compatible protocol
# - SSL is required and enabled by default
# - Use database branches for development/staging
# - Schema changes should go through deploy requests in production
