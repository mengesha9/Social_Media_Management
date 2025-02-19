import aiohttp
import logging
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os
from datetime import datetime
from typing import Optional, Literal, Dict, Any
from langchain_openai import ChatOpenAI
from browser_use import Agent, Controller, ActionResult, Browser, BrowserConfig
from supabase import create_client, Client
from dotenv import load_dotenv
import re
import os
import uuid
import uvicorn
from playwright.async_api import BrowserContext
import json
import os
from supabase import create_client, Client



# Load environment variables and setup
load_dotenv()
logger = logging.getLogger(__name__)

# Initialize core components
controller = Controller()
app = FastAPI()

# Initialize Supabase client
url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")

if not url or not key:
    raise ValueError("SUPABASE_URL and SUPABASE_KEY environment variables must be set")

# Add debug logging
logger.info(f"Initializing Supabase with URL: {url}")
supabase: Client = create_client(url, key)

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

# @controller.registry.action('Handle Authentication')
# async def handle_auth(browser_context: BrowserContext):
#     """Handle login and 2FA if needed"""
#     try:
#         # Try to find and handle "Trust Device" options first
#         trust_device = await browser_context.page.query_selector('text="Trust this device"')
#         if trust_device:
#             await trust_device.click()
#             return ActionResult(success=True)
            
#         # Check for 2FA input field
#         two_fa_input = await browser_context.page.query_selector('input[type="text"][name*="2fa"]')
#         if two_fa_input:
#             # Prompt user to check their email for OTP
#             print("2FA Required: Please check your email for the OTP code and enter it here:")
#             otp = input("Enter OTP: ").strip()
            
#             # Fill OTP in the page
#             await two_fa_input.fill(otp)
#             submit_button = await browser_context.page.query_selector('button[type="submit"]')
#             if submit_button:
#                 await submit_button.click()
            
#             return ActionResult(success=True, message="2FA completed successfully")
            
#         return ActionResult(success=True, message="No authentication required")
#     except Exception as e:
#         return ActionResult(success=False, error=str(e))

# async def get_2fa_token():
#     """Get 2FA code from service"""
#     async with aiohttp.ClientSession() as session:
#         async with session.get(f"https://2fa.live/tok/{os.getenv('TWO_FA_SECRET')}") as response:
#             data = await response.json()
#             return data.get('token')

@app.on_event("startup")
async def startup_event():
    global browser
    browser = Browser(config=BrowserConfig(
        headless=True
    ))
    
    # Add debug logging for Supabase connection
    try:
        response = await supabase.table('scraper_results').select("*").limit(1).execute()
        logger.info("Successfully connected to Supabase")
        logger.info(f"Table response: {response}")
    except Exception as e:
        logger.error(f"Failed to connect to Supabase: {str(e)}")
    
    # Verify table structure on startup
    await verify_table_structure()

@app.on_event("shutdown")
async def shutdown_event():
    if browser:
        await browser.close()

@app.post("/scraper/start")
async def start_scraper(job: ScraperJob):
    start = supabase.table("scraper_results").select("*").execute()
    print(start)
    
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
        
        # Store results
        data = {
            'job_id': job.agentID,
            'user_id': job.userID,
            'job_type': job.job_type,
            'raw_data': extracted_data,
            'parsed_data': {
                'primary': re.findall(r'<\*%>(.*?)<\*%>', extracted_data),
                'temporal': re.findall(r'<\(\)>(.*?)<\(\)>', extracted_data),
                'additional': re.findall(r'<;/>(.*?)<;/>', extracted_data)
            },
            'status': 'completed',
            'created_at': job.createdAt.isoformat(),
            'updated_at': datetime.now().isoformat()
        }
        
        await store_scraping_result(data, job.agentID, job.userID)
        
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
    result = await supabase.table('scraper_results').select('*').eq('job_id', agent_id).execute()
    
    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found")
    return result.data[0]

async def store_scraping_result(data: Dict[str, Any], job_id: str, user_id: str):
    """Store scraping results in Supabase"""
    try:
        response = (
            supabase.table("scraper_results")
            .insert({
                "job_id": job_id,
                "user_id": user_id,
                "job_type": "web_scrape",
                "raw_data": str(data),
                "parsed_data": data,
                "status": "completed"
            })
            .execute()
        )
        return {"success": True, "data": response.data}
    except Exception as e:
        return {"success": False, "error": str(e)}

async def store_bulk_results(results: list[Dict[str, Any]], user_id: str):
    """Store multiple scraping results in Supabase"""
    try:
        formatted_data = [
            {
                "job_id": item.get("id", str(uuid.uuid4())),
                "user_id": user_id,
                "job_type": "web_scrape",
                "raw_data": str(item),
                "parsed_data": item,
                "status": "completed"
            }
            for item in results
        ]
        
        response = (
            supabase.table("scraper_results")
            .insert(formatted_data)
            .execute()
        )
        return {"success": True, "data": response.data}
    except Exception as e:
        return {"success": False, "error": str(e)}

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

# async def handle_gmail_auth(context):
#     """Handle Gmail authentication"""
#     try:
#         gmail_page = await context.new_page()
#         await gmail_page.goto('https://gmail.com')
        
#         # Login to Gmail if needed
#         gmail_login = await gmail_page.query_selector('input[type="email"]')
#         if gmail_login:
#             await gmail_login.fill(os.getenv('GMAIL_EMAIL'))
#             await gmail_page.click('button:has-text("Next")')
#             await gmail_page.wait_for_selector('input[type="password"]')
#             await gmail_page.fill('input[type="password"]', os.getenv('GMAIL_PASSWORD'))
#             await gmail_page.click('button:has-text("Next")')
        
#         return gmail_page
#     except Exception as e:
#         print(f"Error in handle_gmail_auth: {str(e)}")
#         if gmail_page:
#             await gmail_page.close()
#         raise e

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
            # Store in Supabase
            scraper_data = {
                "job_id": job_id,
                "user_id": request.user_id,
                "job_type": "linkedin_scrape",
                "status": "completed",
                "raw_data": str(jobs),
                "parsed_data": json.dumps(jobs)
            }
            
            await supabase.table("scraper_results").insert(scraper_data).execute()
            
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
        # Store error in Supabase
        error_data = {
            "job_id": job_id,
            "user_id": request.user_id,
            "job_type": "linkedin_scrape",
            "status": "failed",
            "error": str(e)
        }
        
        await supabase.table("scraper_results").insert(error_data).execute()
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/jobs/{job_id}")
async def get_job_status(job_id: str):
    """Get the status and results of a specific job"""
    try:
        response = supabase.table('scraper_results')\
            .select("*")\
            .eq('job_id', job_id)\
            .execute()
            
        if response.data:
            return {"success": True, "data": response.data[0]}
        return {"success": False, "message": "Job not found"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

async def verify_table_structure():
    """Verify that the scraper_results table exists with correct structure"""
    try:
        response = await supabase.table('scraper_results')\
            .select("*")\
            .limit(1)\
            .execute()
        
        logger.info("Table structure verified successfully")
        return True
    except Exception as e:
        logger.error(f"Table structure verification failed: {str(e)}")
        return False

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5053)
