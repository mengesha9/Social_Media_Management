import os
import json
import random
import string
import firebase_admin
from firebase_admin import credentials
from firebase_admin import firestore
from typing import TypedDict, Dict, Any, Union, List
from datetime import datetime

# Initialize Firebase Admin

# You'll need to have your service account key JSON file in same directory or update to reference your .env
cred = credentials.Certificate("./serviceAccountKey.json")

firebase_admin.initialize_app(cred)
db = firestore.client()

class CharacterStatus(TypedDict):
    Active: bool
    LastActive: str
    RunningState: str

class CharacterData(TypedDict):
    BuildStep: int
    AuthData: Dict[str, Any]
    BackgroundData: Dict[str, Any]
    ProfileData: Dict[str, Any]
    VoiceData: Dict[str, Any]
    AdvanceData: Dict[str, Any]
    Data: Dict[str, Any]

class CharacterTemplate(TypedDict):
    AgentID: str
    Character: CharacterData
    CreatedAt: int
    UpdatedAt: int
    Status: CharacterStatus
    UserID: str
    HotTemplate: bool
    Category: str

def generate_firebase_uid() -> str:
    """
    Generates a Firebase-style UID (28 characters, alphanumeric)
    """
    # Define the characters that can be used in the UID
    chars = string.ascii_letters + string.digits
    
    # Generate a 28-character UID
    return ''.join(random.choice(chars) for _ in range(28))

def convert_arrays_to_maps(data: Union[Dict, List, Any]) -> Union[Dict, List, Any]:
    """
    Recursively converts arrays within arrays to maps to make them Firebase-compatible.
    """
    if isinstance(data, dict):
        return {k: convert_arrays_to_maps(v) for k, v in data.items()}
    elif isinstance(data, list):
        # If this is a list of primitive values, keep it as is
        if all(not isinstance(x, (dict, list)) for x in data):
            return data
        # If it's a list of complex objects, convert to a map
        return {str(i): convert_arrays_to_maps(item) for i, item in enumerate(data)}
    return data

def upload_template_to_firebase(template: Dict[str, Any], filename: str) -> None:
    try:
        # Get reference to templates collection
        templates_ref = db.collection('templates')
        
        # Generate a Firebase-style UID for the document name
        doc_id = generate_firebase_uid()
        
        # Convert the template data to be Firebase-compatible
        firebase_safe_template = convert_arrays_to_maps(template)
        
        # Add template-specific fields
        template_data = {
            **firebase_safe_template,
        }
        
        # Set the document in Firebase using the Firebase-style UID
        templates_ref.document(doc_id).set(template_data)
        print(f"Successfully uploaded {filename} to Firebase with ID: {doc_id}")
        
    except Exception as error:
        print(f"Error uploading {filename}: {str(error)}")

def send_all_templates_to_firebase() -> None:
    # Get the directory path where this script is located
    directory_path = os.path.dirname(os.path.abspath(__file__))
    
    try:
        # Get all JSON files in the directory
        json_files = [f for f in os.listdir(directory_path) if f.endswith('.character.json')]
        print(f"Found {len(json_files)} character templates to process")
        
        # Process each file
        for file in json_files:
            file_path = os.path.join(directory_path, file)
            
            # Read and parse the JSON file
            with open(file_path, 'r', encoding='utf-8') as f:
                template = json.load(f)
            
            # Upload to Firebase
            upload_template_to_firebase(template, file)
            
        print("All templates have been processed")
        
    except Exception as error:
        print(f"Error processing templates: {str(error)}")

if __name__ == "__main__":
    send_all_templates_to_firebase()
