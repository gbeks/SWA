# Product Requirement Document (PRD)

## Project Name: DanfoRoute (Simplified Public Transport Router for Lagos)
**Version:** 1.0  
**Date:** June 11, 2026  
**Author:** Product Management Team  
**Status:** Approved  
**Target File Format:** Markdown (.md)

---

## 1. Executive Summary & Objective
Lagos daily commuters face a fragmented, unpredictable, and highly informal public transportation system (Danfos, BRT, Korope, LMRT/Trains, Ferries). Existing mapping solutions (like Google Maps) often fail to capture informal transit routes, precise boarding points (parks/garages), and real-time/expected cash fare ranges.

**Objective:** Build a highly simplified, mobile-first web application that allows Lagos commuters to input a starting point and destination to receive immediate, step-by-step public transit directions detailing exactly where to board, which vehicle type to take, transit steps, and expected fare ranges.

---

## 2. Target Audience & User Personas
1. **The Daily Commuter (Efe, 28):** Works in Victoria Island, lives in Mainland (Yaba). Knows his usual route but needs alternative routes when traffic peaks, or accurate fare baselines during fuel price fluctuations.
2. **The Newcomer/Casual Commuter (Amaka, 22):** Just moved to Lagos or visiting a new local government area (LGA). Highly anxious about boarding the wrong danfo or being overcharged by conductors.

---

## 3. Product Principles (The "No Fluff" Guardrails)
*   **Speed over Aesthetics:** The app must load instantly even on poor 3G/4G networks.
*   **Hyper-Local Nuance:** Directions must use names Lagosians recognize (e.g., "Under Bridge", " thereal Costain", " CMS park") rather than vague GPS coordinates.
*   **Clarity on Cost:** Knowing the price beforehand reduces commuting anxiety. Fares must be structured as ranges.

---

## 4. Scope & Feature Requirements

### 4.1. Epic 1: Route Search & Selection (MVP)
*   **FR-1.1: Origin/Destination Input**
    *   Two prominent text fields on the homepage: "Where are you starting from?" and "Where are you going?".
    *   Autosuggestion list populated by a localized database of major landmarks, bus stops, local government areas, and popular hubs (e.g., Ikeja Along, Oshodi Interchange, Berger, Ajah).
*   **FR-1.2: Swap & Clear Actions**
    *   A single-tap button to invert origin and destination.
    *   One-tap clear ("X") for text inputs.

### 4.2. Epic 2: Step-by-Step Directions Engine
*   **FR-2.1: Multi-Leg Transit Breakdown**
    *   Upon searching, display the optimal route options ranked by fewest transfers.
    *   Each route option must break down into explicit chronological steps.
*   **FR-2.2: Vehicle Differentiation**
    *   Clearly label the vehicle type for each leg using distinct tags: `Danfo (Yellow Bus)`, `BRT (Blue/Red Bus)`, `Korope (Mini-bus)`, `Keke Marwa (Tricycle)`, `LMRT (Blue/Red Rail Line)`.
*   **FR-2.3: Micro-Location Boarding Instructions**
    *   Instead of just "Board bus to Obalende", the step must specify the park context: e.g., *"Walk to the park behind the filling station, find the queue for Obalende straight."*

### 4.3. Epic 3: Fare Estimation & Pricing Matrix
*   **FR-3.1: Expected Fare Ranges**
    *   Every leg must show a dynamic fare range (e.g., `₦400 - ₦600`).
    *   Total cumulative route fare range must be prominently displayed at the top of the route option (e.g., `Total Est: ₦1,200 - ₦1,800`).
*   **FR-3.2: Peak vs. Off-Peak Indicator**
    *   Visual toggle or auto-calculation adjusting the fare estimation based on the current time of day (Peak hours: 6:30 AM - 9:30 AM, 4:30 PM - 8:30 PM).

---

## 5. Non-Functional Requirements (NFRs)
*   **Performance:** Total page weight under 1.5MB. Initial Time-to-Interactive (TTI) under 2 seconds on a standard 3G connection.
*   **Mobile-Responsiveness:** Engineered exclusively as a mobile-first web app wrapper (optimized for Chrome on Android and Safari on iOS).
*   **Data Architecture:** Static matrix routing algorithm initially mapped out for top 50 high-traffic Lagos corridors to avoid reliance on expensive, unoptimized live mapping APIs.

---

## 6. User Flow Diagram (Text Representation)
```
[Home Screen] 
   └── Input Origin & Destination 
         └── Tap "Find Routes"
               └── [Route Options Screen] (Shows Total Cost & Time)
                     └── Select Specific Route
                           └── [Detailed Directions Screen] (Step-by-step breakdown with vehicle type, boarding points, and per-leg fares)
```

---

## 7. Data Schema (Core Entities)
```json
{
  "route_id": "R-IKEJA-OBALENDE-01",
  "total_estimated_fare_min": 1000,
  "total_estimated_fare_max": 1500,
  "legs": [
    {
      "step_number": 1,
      "boarding_point": "Ikeja Along Bus Stop (Under Bridge, Mainland Bound)",
      "vehicle_type": "Danfo",
      "destination_point": "Oshodi Interchange",
      "estimated_fare_min": 400,
      "estimated_fare_max": 600
    },
    {
      "step_number": 2,
      "boarding_point": "Oshodi Terminal 3",
      "vehicle_type": "BRT",
      "destination_point": "Obalende Terminal",
      "estimated_fare_min": 600,
      "estimated_fare_max": 900
    }
  ]
}
```

---

## 8. Success Metrics (KPIs)
*   **Search Completion Rate:** % of users who input an origin/destination and successfully view a detailed route breakdown (Target: >85%).
*   **Bounce Rate:** % of users leaving the landing page without initializing a search (Target: <30%).
*   **Return User Rate:** Frequency of weekly repeat searches by individual cached browser sessions (Target: 3x per week).
