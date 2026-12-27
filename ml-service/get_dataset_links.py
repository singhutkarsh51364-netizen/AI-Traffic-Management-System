
import requests

url = "https://zenodo.org/api/records/7964288"

response = requests.get(url, timeout=30)
response.raise_for_status()

data = response.json()

print("\nAVAILABLE DATASET FILES:\n")

for file in data["files"]:
    print("Filename:", file["key"])
    print("Size:", round(file["size"] / (1024 * 1024), 2), "MB")
    print("Download URL:", file["links"]["self"])
    print("-" * 60)
