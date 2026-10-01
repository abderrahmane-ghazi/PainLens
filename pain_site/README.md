# Pain Score – doctor's website

## Run it
```bash
cd BACKEND
pip install -r requirements.txt     # use the same scikit-learn version you trained with
uvicorn server:app --reload
```
Then open **http://127.0.0.1:8000** – the backend serves the website too, so there is nothing else to start.

## Structure
```
BACKEND/
  server.py                 FastAPI: POST /predict, GET /health, serves ../frontend
  outputs/pain_model.joblib model used by the server
  pain_score_model.py       training script (unchanged)
frontend/
  index.html                1. Patient form (name, age, disease list, 7 readings) + Confirm
  result.html               2. Predicted score, scale, readings, print
  history.html              3. Past assessments (kept in this browser only)
  css/style.css             all styling
  js/config.js              diseases list, the 7 parameters, API address  <- edit here
  js/api.js                 the only file that calls the backend
  js/storage.js             last result + history (sessionStorage / localStorage)
  js/intake.js              form building, validation, submit
  js/result.js              result page
  js/history.js             history page
```

## How the link works
Confirm -> `intake.js` validates -> `api.js` POSTs the 7 values to `/predict` ->
the model returns `{pain_score, rounded}` -> saved -> redirect to `result.html`.

## Notes
- Disease is recorded with the patient but is NOT a model input (the training data has no disease column).
- Edit the disease dropdown in `js/config.js` (`DISEASES`).
- Values far outside the training range are flagged on the result page.
- History is stored in the browser (localStorage). Patient data never leaves the computer except the 7 readings sent to your own server.
- If you open the HTML files another way (Live Server, double-click), the pages call http://127.0.0.1:8000 directly; the backend already allows this.
