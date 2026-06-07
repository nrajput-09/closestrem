import redis.asyncio as redis
import os

# Connect to the Redis container running on localhost port 6379
REDIS_URL = os.getenv("REDIS_URL", "redis://127.0.0.1:6379")

# Create a connection pool for efficiency
redis_pool = redis.ConnectionPool.from_url(REDIS_URL, decode_responses=True)

def get_redis():
    return redis.Redis(connection_pool=redis_pool)
