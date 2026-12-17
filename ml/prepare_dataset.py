"""Generate and clean a balanced Indian personal finance & UPI dataset for SpendWise."""

from __future__ import annotations

from pathlib import Path
import random
import re

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT_PATH = REPO_ROOT / "ml" / "data" / "transactions_dataset.csv"
SAMPLES_PER_CATEGORY = 160
RANDOM_SEED = 42

# Strict mapping to SpendWise default categories (backend/app/services/category_service.py)
EXPENSE_CATEGORIES: tuple[str, ...] = (
    "Food & Dining",
    "Transportation",
    "Shopping",
    "Bills & Utilities",
    "Entertainment",
    "Health & Medical",
    "Education",
    "Rent & Housing",
    "Other Expense",
)

INCOME_CATEGORIES: tuple[str, ...] = (
    "Salary",
    "Freelance",
    "Investments",
    "Refunds",
    "Other Income",
)

CATEGORY_SEEDS: dict[str, dict[str, object]] = {
    "Food & Dining": {
        "type": "expense",
        "merchants": [
            "Swiggy",
            "Swigy",
            "Zomato",
            "Zomto",
            "Dominos Pizza",
            "McDonalds",
            "KFC India",
            "Burger King",
            "Starbucks Coffee",
            "Cafe Coffee Day",
            "Chai Point",
            "Haldirams",
            "Barbeque Nation",
            "Biryani Blues",
            "Behrouz Biryani",
            "Pizza Hut",
            "Subway India",
            "Third Wave Coffee",
            "Udupi Darshini",
            "Bikanervala",
            "Saravana Bhavan",
            "Faasos",
            "Box8",
            "EatFit",
        ],
        "contexts": [
            "lunch order",
            "dinner order",
            "breakfast",
            "coffee and snacks",
            "biryani meal",
            "food delivery",
            "order delivered",
            "meal delivered",
            "evening tea",
            "restaurant bill",
            "tiffin service",
            "bakery cake",
            "masala dosa",
            "thali meal",
            "canteen bill",
            "cafe latte",
            "snacks",
            "ice cream",
        ],
    },
    "Transportation": {
        "type": "expense",
        "merchants": [
            "Uber",
            "Ubr",
            "Ola Cabs",
            "Rapido Bike",
            "Namma Yatri Auto",
            "Auto Rickshaw",
            "HP Petrol",
            "IndianOil Petrol",
            "Bharat Petroleum",
            "Shell Fuel Station",
            "Delhi Metro",
            "Mumbai Metro",
            "Namma Metro",
            "IRCTC Rail",
            "RedBus",
            "IndiGo Airlines",
            "Air India",
            "FASTag Recharge",
            "BMTC Bus",
            "BEST Bus",
            "BluSmart Cab",
            "Meru Cabs",
        ],
        "contexts": [
            "cab ride",
            "office commute",
            "airport drop",
            "petrol refill",
            "diesel fuel",
            "auto fare",
            "metro card recharge",
            "train ticket",
            "bus ticket",
            "toll plaza",
            "parking fee",
            "bike taxi",
            "highway fuel",
            "flight booking",
            "station transfer",
            "ride fare",
        ],
    },
    "Shopping": {
        "type": "expense",
        "merchants": [
            "Amazon India",
            "Amzon",
            "Flipkart",
            "Flipkrt",
            "DMart",
            "D-Mart",
            "Myntra",
            "Ajio",
            "Nykaa",
            "Meesho",
            "Reliance Smart",
            "BigBasket",
            "Blinkit",
            "Zepto",
            "Croma Electronics",
            "Decathlon",
            "Westside",
            "Zara India",
            "JioMart",
            "Tata Cliq",
            "Lifestyle Store",
            "Max Fashion",
        ],
        "contexts": [
            "grocery shopping",
            "online shopping",
            "monthly groceries",
            "clothes order",
            "running shoes",
            "electronics purchase",
            "household items",
            "skincare order",
            "supermarket bill",
            "kitchen essentials",
            "fashion apparel",
            "backpack purchase",
            "phone accessories",
            "gift purchase",
            "home decor",
            "jacket order",
        ],
    },
    "Bills & Utilities": {
        "type": "expense",
        "merchants": [
            "BESCOM Electricity",
            "MSEDCL Power",
            "Tata Power",
            "Adani Electricity",
            "Jio Prepaid",
            "JioFiber",
            "Airtel Postpaid",
            "Airtel Xstream",
            "Vi Mobile",
            "ACT Fibernet",
            "Indane Gas",
            "HP Gas Cylinder",
            "Mahanagar Gas",
            "Tata Play DTH",
            "BWSSB Water Bill",
            "BSNL Broadband",
            "HDFC Credit Card Bill",
            "SBI Card Payment",
        ],
        "contexts": [
            "electricity bill",
            "electricty bill",
            "mobile recharge",
            "wifi broadband bill",
            "cooking gas cylinder",
            "piped gas bill",
            "water bill payment",
            "dth recharge",
            "postpaid bill",
            "fiber internet bill",
            "utility payment",
            "power bill",
            "monthly bill",
            "credit card bill",
            "prepaid pack",
            "telephone bill",
        ],
    },
    "Entertainment": {
        "type": "expense",
        "merchants": [
            "Netflix",
            "Netflx",
            "Amazon Prime Video",
            "Disney Hotstar",
            "Spotify",
            "YouTube Premium",
            "SonyLIV",
            "Zee5",
            "BookMyShow",
            "PVR Cinemas",
            "INOX Movies",
            "Steam Games",
            "PlayStation Store",
            "Wonderla",
            "Smaaash Gaming",
            "Cinepolis",
            "Apple Music",
            "JioCinema",
        ],
        "contexts": [
            "monthly subscription",
            "movie tickets",
            "imax show",
            "streaming plan",
            "music subscription",
            "concert ticket",
            "gaming topup",
            "weekend movie",
            "comedy show pass",
            "amusement park entry",
            "bowling night",
            "ott renewal",
            "popcorn and movie",
            "cricket match ticket",
            "arcade pass",
            "annual ott plan",
        ],
    },
    "Health & Medical": {
        "type": "expense",
        "merchants": [
            "Apollo Pharmacy",
            "MedPlus Pharmacy",
            "Tata 1mg",
            "PharmEasy",
            "Netmeds",
            "Practo Clinic",
            "Dr Lal PathLabs",
            "Thyrocare",
            "Manipal Hospital",
            "Fortis Healthcare",
            "Max Hospital",
            "Cult.fit",
            "Lenskart",
            "Clove Dental",
            "Aster Clinic",
            "Pharmeasy",
        ],
        "contexts": [
            "pharmacy medicines",
            "pharmcy meds",
            "doctor consultation",
            "blood test lab",
            "dental checkup",
            "eye glasses",
            "prescription tablets",
            "hospital billing",
            "health checkup",
            "physiotherapy session",
            "gym membership",
            "medical supplies",
            "diagnostic scan",
            "clinic visit",
            "vitamin supplements",
            "vaccination fee",
        ],
    },
    "Education": {
        "type": "expense",
        "merchants": [
            "College Fees",
            "Collge Fees",
            "University Portal",
            "Udemy",
            "Coursera",
            "Unacademy",
            "PhysicsWallah",
            "Byjus",
            "Crossword Bookstore",
            "Sapna Book House",
            "NPTEL Exam",
            "AWS Certification",
            "British Council",
            "Allen Career",
            "UpGrad",
            "Scaler Academy",
        ],
        "contexts": [
            "semester tuition fee",
            "college fees",
            "exam registration",
            "online course",
            "textbooks and notes",
            "stationery supplies",
            "workshop registration",
            "coaching fees",
            "certification exam",
            "library membership",
            "school fee",
            "hostel academic fee",
            "programming bootcamp",
            "mock test series",
            "kindle study book",
            "lab manual",
        ],
    },
    "Rent & Housing": {
        "type": "expense",
        "merchants": [
            "NoBroker Rent",
            "MyGate Society",
            "Urban Company",
            "Furlenco",
            "RentoMojo",
            "Zolo Stays",
            "Stanza Living",
            "Landlord Transfer",
            "Apartment Association",
            "Wakefit Home",
            "NestAway",
            "Colive PG",
            "Magicbricks Rent",
            "Housing.com Pay",
            "CommonFloor Society",
            "Pepperfry Rent",
        ],
        "contexts": [
            "monthly house rent",
            "flat rent",
            "pg room rent",
            "hostel room rent",
            "society maintenance",
            "security deposit",
            "maid salary",
            "cook salary",
            "plumber repair",
            "electrician service",
            "furniture rental",
            "appliance rental",
            "ac servicing",
            "deep home cleaning",
            "water tanker",
            "brokerage fee",
        ],
    },
    "Other Expense": {
        "type": "expense",
        "merchants": [
            "DTDC Courier",
            "BlueDart",
            "India Post",
            "ATM Cash Withdrawal",
            "SBI Service Charge",
            "HDFC Bank Fee",
            "Jawed Habib Salon",
            "Laundry Express",
            "GiveIndia Charity",
            "Temple Trust",
            "Pet Care Clinic",
            "Local Xerox Shop",
            "Delhivery Parcel",
            "Tumbledry Laundry",
            "Naturals Salon",
            "Milaap Donation",
        ],
        "contexts": [
            "courier parcel",
            "atm cash withdrawal",
            "bank charges",
            "haircut and grooming",
            "dry cleaning",
            "laundry service",
            "charity donation",
            "xerox and printout",
            "notary stamp duty",
            "passport photo",
            "tailoring alteration",
            "pet grooming",
            "miscellaneous charge",
            "locker renewal fee",
            "postage fee",
            "gift wrapping",
        ],
    },
    "Salary": {
        "type": "income",
        "merchants": [
            "Infosys Payroll",
            "TCS Salary",
            "Wipro Payroll",
            "Accenture India",
            "Razorpay Payroll",
            "Zoho Corp",
            "Employer Payroll",
            "HDFC Salary Credit",
            "ICICI Payroll",
            "Tech Mahindra",
            "Flipkart Payroll",
            "Deloitte India",
            "HCL Technologies",
            "Capgemini India",
            "Swiggy Payroll",
            "Paytm HR Payroll",
        ],
        "contexts": [
            "monthly salary",
            "salary credited",
            "salry credit",
            "payroll deposit",
            "annual bonus",
            "performance bonus",
            "internship stipend",
            "arrears payout",
            "overtime allowance",
            "leave encashment",
            "joining bonus",
            "variable pay",
            "net salary transfer",
            "shift allowance",
            "festival bonus",
            "relocation allowance",
        ],
    },
    "Freelance": {
        "type": "income",
        "merchants": [
            "Upwork Escrow",
            "Fiverr Payout",
            "Toptal",
            "Deel Contractor",
            "Payoneer Client",
            "Stripe Payout",
            "Client Invoice",
            "Design Studio",
            "Web Consulting",
            "Freelancer Payout",
            "Wise Transfer",
            "Agency Retainer",
            "Remote Client",
            "RazorpayX Payout",
            "Gumroad Creator",
            "Topmate Consulting",
        ],
        "contexts": [
            "freelance payment",
            "consulting fee",
            "project milestone",
            "ui design invoice",
            "web development fee",
            "tutoring payment",
            "content writing fee",
            "monthly retainer",
            "audit consultation",
            "video editing payout",
            "software contract",
            "freelnce payout",
            "api integration fee",
            "graphic design fee",
            "mentorship session",
            "code review fee",
        ],
    },
    "Investments": {
        "type": "income",
        "merchants": [
            "Zerodha Coin",
            "Groww Mutual Fund",
            "HDFC Mutual Fund",
            "SBI Mutual Fund",
            "ICICI Prudential",
            "Kuvera SIP",
            "CDSL Dividend",
            "PPF Account",
            "RBI Sovereign Gold",
            "Nippon India MF",
            "Fixed Deposit",
            "Nifty 50 Index",
            "Axis Mutual Fund",
            "INDmoney Portfolio",
            "Post Office MIS",
            "NSDL Bond Interest",
        ],
        "contexts": [
            "sip installment",
            "mutual fund sip",
            "equity dividend",
            "fd interest credited",
            "savings interest",
            "mf redemption",
            "stock dividend",
            "bond coupon",
            "ppf interest",
            "nps return",
            "sgb interest",
            "capital gains payout",
            "quarterly dividend",
            "rd maturity interest",
            "etf dividend credit",
            "treasury bill yield",
        ],
    },
    "Refunds": {
        "type": "income",
        "merchants": [
            "Amazon Refund",
            "Flipkart Refund",
            "Swiggy Refund",
            "Zomato Refund",
            "IRCTC Refund",
            "MakeMyTrip Refund",
            "Myntra Return",
            "BookMyShow Refund",
            "Income Tax Refund",
            "NPCI UPI Reversal",
            "Paytm Cashback",
            "CRED Cashback",
            "Uber Refund",
            "Ajio Return",
            "BigBasket Refund",
            "Goibibo Refund",
        ],
        "contexts": [
            "order refund",
            "cancelled ticket refund",
            "failed upi reversal",
            "cashback credited",
            "return refund",
            "security deposit refund",
            "tax refund credited",
            "duplicate charge reversal",
            "wallet refund",
            "merchant refund",
            "refnd credited",
            "card cashback",
            "flight cancellation refund",
            "partial item refund",
            "auto reversal credit",
            "promo cashback",
        ],
    },
    "Other Income": {
        "type": "income",
        "merchants": [
            "Family Transfer",
            "Splitwise Settlement",
            "Friend UPI",
            "Office Reimbursement",
            "Birthday Gift",
            "OLX Sale",
            "Tenant Rent",
            "Referral Reward",
            "Bank Cash Deposit",
            "Insurance Claim",
            "Scholarship Credit",
            "Contest Prize",
            "Parents Allowance",
            "GPay Scratch Reward",
            "Resale Buyer",
            "Flatmate Settlement",
        ],
        "contexts": [
            "gift received",
            "pocket money",
            "expense reimbursement",
            "friend split settled",
            "sold old laptop",
            "referral bonus",
            "rental income",
            "cash deposit",
            "medical claim payout",
            "festival gift",
            "travel claim settled",
            "miscellaneous credit",
            "dinner split received",
            "used phone sale",
            "merit scholarship",
            "cash reward credit",
        ],
    },
}

UPI_HANDLES: tuple[str, ...] = ("@okaxis", "@okicici", "@ybl", "@oksbi", "@paytm")


def clean_transaction_text(text: str) -> str:
    """Normalize raw UPI / bank statement descriptions for TF-IDF feature extraction."""
    if not isinstance(text, str):
        return ""
    value = text.lower().strip()
    # Strip UPI handles such as @okicici or @ybl
    value = re.sub(r"@[a-z0-9._-]+", " ", value)
    # Remove common bank/UPI routing prefixes & codes
    value = re.sub(
        r"\b(upi|imps|neft|rtgs|dr|cr|p2m|p2a|txn|ref|utr|pos|ach|vpa|id)\b",
        " ",
        value,
    )
    # Remove numeric reference IDs (3+ digits) and currency markers
    value = re.sub(r"\b\d{3,}\b", " ", value)
    value = re.sub(r"[₹$,./_\-:;#*]+", " ", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value


def _synthesize_raw_description(
    merchant: str,
    context: str,
    tx_type: str,
    category: str,
    rng: random.Random,
    template_idx: int,
) -> str:
    """Format a realistic Indian financial description or noisy UPI string."""
    ref_num = rng.randint(100000, 999999)
    short_code = rng.randint(1000, 9999)
    compact_merchant = re.sub(r"[^a-zA-Z0-9]", "", merchant).upper()[:12]
    handle = rng.choice(UPI_HANDLES)
    direction = "DR" if tx_type == "expense" else "CR"

    if tx_type == "expense":
        templates = [
            f"{merchant} {context}",
            f"Paid to {merchant} for {context}",
            f"Debited for {merchant} {context}",
            f"Sent transfer to {merchant} {context}",
            f"{merchant} {context} purchase",
            f"{merchant} order {context}",
            f"{merchant} bill paid {context}"
            if category == "Bills & Utilities"
            else f"{merchant} {context} delivered"
            if category == "Food & Dining"
            else f"{merchant} {context} paid",
            f"UPI/{direction}/{ref_num}/{merchant} {context}",
            f"UPI-{compact_merchant}-{short_code}{handle} {context}",
            f"{merchant} - {context} ({short_code})",
            f"UPI/P2M/{ref_num}/{merchant} {context}",
            f"POS {ref_num} {merchant} {context}",
        ]
    else:
        templates = [
            f"{merchant} {context}",
            f"Received from {merchant} {context}",
            f"Credited by {merchant} {context}",
            f"Transfer received {merchant} {context}",
            f"{merchant} refund credited"
            if category == "Refunds"
            else f"{merchant} {context} credited",
            f"UPI/{direction}/{ref_num}/{merchant} {context}",
            f"UPI-{compact_merchant}-{short_code}{handle} {context}",
            f"{merchant} - {context} ({short_code})",
            f"IMPS/P2M/{ref_num}/{merchant} {context}",
            f"NEFT {direction} {ref_num} {merchant} {context}",
        ]
    return templates[template_idx % len(templates)]


def build_dataset(
    samples_per_category: int = SAMPLES_PER_CATEGORY,
    seed: int = RANDOM_SEED,
) -> pd.DataFrame:
    """Generate a balanced, leak-free dataset mapped to SpendWise default categories."""
    rng = random.Random(seed)
    rows: list[dict[str, str]] = []
    seen_cleaned: set[str] = set()

    for category, cfg in CATEGORY_SEEDS.items():
        tx_type = str(cfg["type"])
        merchants = list(cfg["merchants"])
        contexts = list(cfg["contexts"])

        # Deterministic shuffled Cartesian pairs so every sample is distinct
        pairs = [(m, c) for m in merchants for c in contexts]
        rng.shuffle(pairs)

        collected = 0
        idx = 0
        while collected < samples_per_category and idx < len(pairs) * 3:
            merchant, context = pairs[idx % len(pairs)]
            raw_desc = _synthesize_raw_description(
                merchant, context, tx_type, category, rng, idx
            )
            cleaned = clean_transaction_text(raw_desc)
            idx += 1

            if not cleaned or cleaned in seen_cleaned:
                continue

            seen_cleaned.add(cleaned)
            rows.append(
                {
                    "description": raw_desc,
                    "cleaned_description": cleaned,
                    "transaction_type": tx_type,
                    "category": category,
                }
            )
            collected += 1

        if collected < samples_per_category:
            raise RuntimeError(
                f"Only generated {collected}/{samples_per_category} unique samples for {category}"
            )

    df = pd.DataFrame(rows)
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return df


def main(output_path: Path = DEFAULT_OUTPUT_PATH) -> Path:
    """Build and save the cleaned transaction dataset CSV."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df = build_dataset()
    df.to_csv(output_path, index=False, encoding="utf-8")

    print(f"Dataset saved to: {output_path}")
    print(f"Total rows: {len(df)} | Unique cleaned descriptions: {df['cleaned_description'].nunique()}")
    print("\nClass distribution:")
    print(df["category"].value_counts().sort_index().to_string())
    return output_path


if __name__ == "__main__":
    main()
