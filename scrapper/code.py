import logging
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os
from datetime import datetime
from typing import Optional, Literal
from langchain_openai import ChatOpenAI
from browser_use import Agent, Controller, Browser, BrowserConfig
from dotenv import load_dotenv
import os
import uuid
import uvicorn
from playwright.async_api import BrowserContext

import os



# Load environment variables and setup
load_dotenv()
logger = logging.getLogger(__name__)

# Initialize core components
controller = Controller(chrome_options={
    'user_data_dir': os.getenv('CHROME_USER_DATA_DIR', '/tmp/chrome-user-data'),
    'no_sandbox': True,
    'disable_dev_shm_usage': True,
    'disable_gpu': True,
    'headless': True
})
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

class LinkedInJobRequest(BaseModel):
    search_query: str
    location: Optional[str] = None
    job_type: Optional[str] = None
    experience_level: Optional[str] = None
    user_id: str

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
    
    Authentication:
    - Use provided credentials
    - Handle 2FA if encountered
    - Maintain session integrity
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
        # Setup agent with appropriate prompt
        task_prompt = get_task_prompt(job.job_type, job.search_path, job.prompt)
        agent = Agent(
            task=task_prompt,
            llm=ChatOpenAI(model="gpt-4o", api_key=os.getenv("OPENAI_API_KEY")),
            browser=browser,
            controller=controller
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

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")
    return result.data[0]
    
    # Temporary response
    return {"status": "Status endpoint disabled - database removed"}


@controller.registry.action('Extract LinkedIn Jobs')
async def extract_linkedin_jobs(page, search_query: str, location: Optional[str] = None, job_type: Optional[str] = None, experience_level: Optional[str] = None):
    """Extract job listings from LinkedIn using browser_use"""
    try:
        # Construct LinkedIn jobs URL
        base_url = "https://www.linkedin.com/jobs/search/?"
        params = [f"keywords={search_query}"]
        if location:
            params.append(f"location={location}")
        if job_type:
            params.append(f"f_JT={job_type}")
        if experience_level:
            params.append(f"f_E={experience_level}")
        
        search_url = base_url + "&".join(params)
        
        # Navigate to the page
        await page.goto(search_url)
        await page.wait_for_selector(".jobs-search__results-list")
        
        # Scroll to load more jobs
        for _ in range(3):
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await page.wait_for_timeout(1000)
        
        # Extract job data using browser_use's evaluate
        jobs = await page.evaluate("""
            () => {
                const jobs = [];
                const listings = document.querySelectorAll('.jobs-search__results-list > li');
                
                listings.forEach(listing => {
                    const titleElement = listing.querySelector('h3.base-search-card__title');
                    const companyElement = listing.querySelector('h4.base-search-card__subtitle');
                    const locationElement = listing.querySelector('.job-search-card__location');
                    const linkElement = listing.querySelector('a.base-card__full-link');
                    const dateElement = listing.querySelector('time');
                    
                    if (titleElement && companyElement) {
                        jobs.push({
                            title: titleElement.innerText.trim(),
                            company: companyElement.innerText.trim(),
                            location: locationElement ? locationElement.innerText.trim() : null,
                            link: linkElement ? linkElement.href : null,
                            posted_date: dateElement ? dateElement.getAttribute('datetime') : null,
                            platform: 'linkedin'
                        });
                    }
                });
                
                return jobs;
            }
        """)
        
        return jobs
    except Exception as e:
        logger.error(f"Error in extract_linkedin_jobs: {str(e)}")
        raise e

@app.post("/api/scrape/linkedin-jobs")
async def scrape_linkedin_jobs(request: LinkedInJobRequest):
    job_id = str(uuid.uuid4())
    
    try:
        # Create task prompt for LinkedIn jobs
        task_prompt = f"""
        Task: Navigate to LinkedIn jobs and search for the following:
        - Search Query: {request.search_query}
        - Location: {request.location or 'Any'}
        - Job Type: {request.job_type or 'Any'}
        - Experience Level: {request.experience_level or 'Any'}
        
        Steps:
        1. Go to linkedin.com/jobs
        2. Enter search terms
        3. Apply filters if specified
        4. Collect at least 10 job listings
        5. For each job extract:
           - Title
           - Company
           - Location
           - Posted Date
           - Job Link
        
        Format each job as a JSON object.
        """
        
        # Setup agent with the task
        agent = Agent(
            task=task_prompt,
            llm=ChatOpenAI(
                model="gpt-4",
                api_key=os.getenv("OPENAI_API_KEY"),
                temperature=0
            ),
            browser=browser,
            controller=controller
        )
        
        # Execute scraping
        result = await agent.run()
        jobs = result.final_result()
        
        if jobs:
            return {
                "success": True,
                "job_id": job_id,
                "message": "Successfully scraped jobs",
                "data": jobs
            }
        
        return {
            "success": False,
            "job_id": job_id,
            "message": "No jobs found",
            "data": []
        }
            
    except Exception as e:
        logger.error(f"Error in scrape_linkedin_jobs: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/jobs/{job_id}")
async def get_job_status(job_id: str):
    """Get the status and results of a specific job"""
    return {"message": "Job status endpoint disabled - database removed"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

# Comment out table verification function
# async def verify_table_structure():
#     """Verify that the scraper_results table exists with correct structure"""
#     ...

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5053)
