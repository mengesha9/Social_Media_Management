import logging
from dotenv import load_dotenv
load_dotenv(override=True)

import os
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from browser_use import Agent, Browser, BrowserConfig
from datetime import datetime
from typing import Optional, Literal
import uuid
import uvicorn


# Load environment variables and setup
logger = logging.getLogger(__name__)

# Initialize core components
app = FastAPI()

# Job type definitions
JOB_TYPES = {
    "linkedin": {
        "base_url": "https://www.linkedin.com",
        "search_paths": ["jobs", "people", "companies"]
    },
    "reddit": {
        "base_url": "https://www.reddit.com",
        "search_paths": ["r/", "user/"]
    },
    "twitter": {
        "base_url": "https://twitter.com",
        "search_paths": ["search", "hashtag"]
    }
}

class ScraperJob(BaseModel):
    userID: str
    prompt: str
    job_type: Literal["linkedin", "reddit", "twitter"]
    search_path: str
    agentID: Optional[str] = None
    status: Optional[str] = "in_progress"
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

def get_task_prompt(job_type: str, search_path: str, custom_prompt: str) -> str:
    base_prompt = f"""
    Task: Scrape data from {job_type.capitalize()} using path: {search_path}
    
    Custom Instructions: {custom_prompt}
    
    Data Collection Format:
    1. Primary Data:
        - Company/User: <*%>name<*%>
        - Title/Post: <*%>content<*%>
        - Location: <*%>location<*%>
        - Metrics: <*%>engagement_metrics<*%>
    
    2. Temporal Data:
        - Posted/Updated: <()>timestamp<()>
        
    3. Additional Data:
        - Details: <;/>extended_info<;/>
        - Links: <;/>related_links<;/>
        
    Requirements:
    1. Collect minimum 10 relevant results
    2. Maintain delimiter structure
    3. Handle rate limiting gracefully
    4. Skip sponsored/promoted content
    5. Verify data authenticity
    """
    return base_prompt

@app.on_event("startup")
async def startup_event():
    global browser
    browser = Browser(config=BrowserConfig(
        headless=True  # Set headless to True for Docker environment
    ))

@app.on_event("shutdown")
async def shutdown_event():
    if browser:
        await browser.close()

@app.post("/scraper/start")
async def start_scraper(job: ScraperJob):
    if job.job_type not in JOB_TYPES:
        raise HTTPException(status_code=400, detail="Invalid job type")

    job.agentID = f"{job.job_type}-{int(datetime.now().timestamp())}"
    job.createdAt = datetime.now()

    try:
        print("OPENAI_API_KEY:", os.getenv("OPENAI_API_KEY"))
        print("All environment variables:", dict(os.environ))
        # Setup agent with appropriate prompt
        task_prompt = get_task_prompt(job.job_type, job.search_path, job.prompt)
        agent = Agent(
            task=task_prompt,
            llm=ChatOpenAI(
                model="gpt-4o",
                api_key=os.getenv("OPENAI_API_KEY"),
                base_url="https://api.openai.com/v1"
            ),
            browser=browser,
        )

        # Execute scraping
        result = await agent.run()
        extracted_data = result.final_result()

        return {
            "agentID": job.agentID,
            "status": "completed",
            "result": extracted_data
        }

    except Exception as e:
        logger.error(f"Scraper error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/scraper/status/{agent_id}")
async def get_status(agent_id: str):
    return {"status": "Status endpoint disabled - database removed"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5055)