from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from datetime import timedelta

import agripulse
from database import create_tables, get_db, User
from auth import (
    hash_password, verify_password,
    create_access_token, get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES
)

# ── App setup ────────────────────────────────────────────────────
app = FastAPI(title="AgriPulse API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Startup ──────────────────────────────────────────────────────
@app.on_event("startup")
def startup_event():
    create_tables()
    print("[OK] Database tables created/verified.")
    print("[OK] Initialising AgriPulse mock farming data...")
    agripulse.initialize_mock_data()
    print("[OK] System ready.")

# ══════════════════════════════════════════════════════════════════
# AUTH Pydantic Schemas
# ══════════════════════════════════════════════════════════════════
class RegisterRequest(BaseModel):
    username:  str
    email:     str
    full_name: str
    password:  str
    role:      str = "farmer"   # farmer | analyst | admin

class UserOut(BaseModel):
    id:        int
    username:  str
    email:     str
    full_name: str
    role:      str

    class Config:
        from_attributes = True

class TokenOut(BaseModel):
    access_token: str
    token_type:   str
    user:         UserOut

# ══════════════════════════════════════════════════════════════════
# AUTH ROUTES  (/auth/*)
# ══════════════════════════════════════════════════════════════════
@app.post("/auth/register", response_model=TokenOut, tags=["Auth"])
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """Create a new account and return a JWT immediately (auto-login)."""
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    new_user = User(
        username  = req.username,
        email     = req.email,
        full_name = req.full_name,
        role      = req.role,
        hashed_pw = hash_password(req.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(
        {"sub": new_user.username, "role": new_user.role},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": token, "token_type": "bearer", "user": new_user}


@app.post("/auth/login", response_model=TokenOut, tags=["Auth"])
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Authenticate with username + password, return JWT."""
    user = db.query(User).filter(User.username == form.username).first()
    if not user or not verify_password(form.password, user.hashed_pw):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token(
        {"sub": user.username, "role": user.role},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/auth/me", response_model=UserOut, tags=["Auth"])
def me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return current_user


@app.get("/auth/users", tags=["Auth"])
def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Admin-only: list all registered users."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    users = db.query(User).all()
    return {"success": True, "count": len(users), "users": [
        {"id": u.id, "username": u.username, "email": u.email,
         "full_name": u.full_name, "role": u.role,
         "created_at": u.created_at.isoformat()} for u in users
    ]}

# ══════════════════════════════════════════════════════════════════
# AGRI API ROUTES — all protected by JWT
# ══════════════════════════════════════════════════════════════════

# ── Pydantic models ───────────────────────────────────────────────
class Farmer(BaseModel):
    farmer_id:  str
    name:       str
    region:     str
    land_size:  float

class CropSelection(BaseModel):
    farmer_id:  str
    crop_name:  str
    soil_type:  str
    season:     str

class YieldPrediction(BaseModel):
    farmer_id:   str
    crop_name:   str
    rainfall:    float
    temperature: float

# ── Protected agri endpoints ──────────────────────────────────────
@app.post("/api/farmer", tags=["Agri"])
def create_farmer(
    farmer: Farmer,
    current_user: User = Depends(get_current_user)
):
    result = agripulse.add_farmer(farmer.farmer_id, farmer.name, farmer.region, farmer.land_size)
    if result:
        return {"success": True, "message": "Farmer registered successfully."}
    raise HTTPException(status_code=400, detail="Farmer ID already exists.")


@app.post("/api/crop_selection", tags=["Agri"])
def select_crop(
    selection: CropSelection,
    current_user: User = Depends(get_current_user)
):
    success, status_str = agripulse.select_crop(
        selection.farmer_id, selection.crop_name, selection.soil_type, selection.season
    )
    if success:
        return {"success": True, "suitability": status_str}
    raise HTTPException(status_code=404, detail=status_str)


@app.post("/api/predict_yield", tags=["Agri"])
def predict_yield(
    pred: YieldPrediction,
    current_user: User = Depends(get_current_user)
):
    result = agripulse.predict_yield(pred.farmer_id, pred.crop_name, pred.rainfall, pred.temperature)
    if result == 0:
        raise HTTPException(status_code=404, detail="Farmer not found or prediction failed.")
    return {"success": True, "data": result}


@app.get("/api/risk_analysis", tags=["Agri"])
def risk_analysis(
    farmer_id: str,
    crop_name: str,
    rainfall_level: str,
    current_user: User = Depends(get_current_user)
):
    result = agripulse.analyze_risk(farmer_id, crop_name, rainfall_level)
    if result and "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return {"success": True, "data": result}


@app.get("/api/market_demand", tags=["Agri"])
def market_demand(
    crop_name: str,
    current_user: User = Depends(get_current_user)
):
    status_str = agripulse.analyze_market_demand(crop_name.capitalize())
    price = agripulse.MARKET_DATA.get(crop_name.capitalize(), {}).get("price_per_unit", "N/A")
    return {"success": True, "status": status_str, "price": price}


@app.get("/api/reward_engine", tags=["Agri"])
def reward_engine(current_user: User = Depends(get_current_user)):
    result = agripulse.run_reward_engine()
    if not result:
        return {"success": False, "message": "No farmers registered."}
    return {"success": True, "data": result}


@app.get("/api/analytics", tags=["Agri"])
def get_analytics(current_user: User = Depends(get_current_user)):
    result = agripulse.generate_smart_analytics()
    if not result:
        return {"success": False, "message": "No yield data available."}
    # Convert sets to lists for JSON serialisation
    result["unique_crops"]      = list(result.get("unique_crops", []))
    result["unique_regions"]    = list(result.get("unique_regions", []))
    result["unique_soil_types"] = list(result.get("unique_soil_types", []))
    # Ensure reward_winner is a plain dict (no nested non-serializable objects)
    rw = result.get("reward_winner", {})
    result["reward_winner"] = {
        "farmer_id": rw.get("farmer_id"),
        "name":      rw.get("name"),
        "region":    rw.get("region"),
        "land_size": rw.get("land_size"),
    }
    return {"success": True, "data": result}


@app.get("/api/recursive_yield", tags=["Agri"])
def get_recursive_yield(current_user: User = Depends(get_current_user)):
    if not agripulse.yield_data:
        return {"success": False, "message": "No yield data available."}
    total = agripulse.recursive_total_yield(agripulse.yield_data)
    return {"success": True, "total_yield": round(total, 2)}


@app.get("/api/data/farmers", tags=["Agri"])
def get_farmers(current_user: User = Depends(get_current_user)):
    return {"success": True, "data": agripulse.farmer_records}


@app.get("/api/data/crops", tags=["Agri"])
def get_crops(current_user: User = Depends(get_current_user)):
    return {"success": True, "data": agripulse.AVAILABLE_CROPS}
