# Product Requirement Document (PRD) & Technical Specifications

## Project Name: DanfoRoute (Simplified Public Transport Router for Lagos)
**Version:** 1.1  
**Date:** June 11, 2026  
**Author:** Technical Product Management & Architecture Team  
**Status:** Under Review  
**Target File Format:** Markdown (.md)

---

## 1. Executive Summary & Core Objective

### 1.1 Problem Statement
Lagos daily commuters navigate one of the most complex, fragmented, and highly informal public transportation ecosystems in sub-Saharan Africa. The system blends formal transit—such as the Bus Rapid Transit (BRT), Lagos Mass Rail Transit (LMRT Blue/Red lines), and Lagos Ferry Services (LAGFERRY)—with a massive informal layer consisting of over 50,000 commercial midi-buses (*Danfos*), mini-buses (*Koropes*), tricycles (*Keke Marwa*), and shared taxis.

Standard global mapping solutions (e.g., Google Maps, Apple Maps) consistently fail Lagos commuters due to three core structural gaps:
1. **Lack of Informal Transit Graphs:** They lack route configurations for non-digitized, informal road corridors.
2. **Abstract Spatial Anchors:** They provide GPS-coordinate drops instead of vernacular physical landmarks used locally (e.g., instructing a user to "Head Southwest" instead of saying *"Walk towards the park behind Mobil Filling Station at Under Bridge"*).
3. **Absence of Financial Visibility:** They omit volatile cash-based fare pricing, leaving commuters vulnerable to price gouging by conductors during peak hours or weather disruptions.

### 1.2 Product Objective
To build an ultra-lightweight, high-performance, mobile-first web application that maps out multi-leg, multi-modal routes across Lagos. The application will compute and output explicit step-by-step directions indicating exact boarding structures, localized physical landmarks, vehicle identifiers, and dynamic peak/off-peak cash fare ranges.

### 1.3 Scope Boundaries
*   **In Scope (MVP):** Static and semi-dynamic matrix routing across top 100 high-density Lagos commuting corridors; dynamic calculation of cash fare ranges based on time/weather flags; structural textual boarding blueprints; PWA deployment profile optimized for low-tier Android hardware.
*   **Out of Scope (MVP):** Real-time GPS bus tracking (via OBD units); in-app wallet or digital payment integration; crowd-sourced live traffic reporting algorithms.

---

## 2. Product Principles & Guardrails
*   **Hyper-Local Nuance Over Strict Mapping:** Geopolitical coordinates are secondary to semantic context. If an engineer must choose between displaying a precise latitude/longitude marker or a robust string description like *"Under Bridge, beside the vulcanizer"*, the string description takes precedence.
*   **Performance As A Feature:** Minimum page footprint, zero heavy JS UI runtimes, and aggressive client-side caching. The platform must execute a routing query on low-tier smartphones connected to degraded 3G networks in under 2.0 seconds.
*   **Cost Clarity:** Commuting anxiety in Lagos is fundamentally linked to variable pricing. Providing a reliable baseline fare configuration is as critical as mapping the physical path itself.

---

## 3. Scope & Detailed Functional Requirements

### 3.1 Epic 1: Search, Geolocation & Tokenized Input Engine
*   **FR-1.1: Localized Semantic Search Autofill**
    *   The origin and destination text fields must prioritize a proprietary database of localized terms, transportation hubs, markets, and colloquial names over standardized street indexes.
    *   *Example:* Inputting "Ikeja" must prompt localized hubs: `Ikeja Along (Mainland Bound)`, `Ikeja Along (Agege Bound)`, `Computer Village Gate 1`, `Allen Avenue Roundabout`.
*   **FR-1.2: Geo-Inverse Matching**
    *   If a user selects "Use Current Location", the app must calculate the closest known transportation node or landmark from the database using a Haversine proximity scan, mapping the user to a starting hub rather than a generic street address.
*   **FR-1.3: Query State Actions**
    *   Provide physical interactive bounds for quick UI manipulation: a standard spatial inverse toggle (swap Origin $\rightleftharpoons$ Destination) and immediate state deletion ("X" token clear).

### 3.2 Epic 2: Multi-Leg Route Logic & Modality Disambiguation
*   **FR-2.1: Route Synthesis & Prioritization**
    *   The routing engine must evaluate and serve up to 3 viable path alternatives, sorted by the following hierarchy:
        1. Fewest vehicular switches/transfers.
        2. Lowest aggregate cost profile.
        3. Maximum utilization of dedicated transit corridors (e.g., BRT, Rail) to bypass gridlock.
*   **FR-2.2: Modality Tagging and Visual Demarcation**
    *   Every leg within an executed route configuration must be appended with a unique metadata tag mapping to specific vehicle profiles.
    *   *Modality Matrix Table:*
        | Modality ID | System Label | Display String | Primary Operational Pattern |
        | :--- | :--- | :--- | :--- |
        | `MOD-DANFO` | Danfo | `Danfo (Yellow Bus)` | Informal, cash-only, variable filling speeds. |
        | `MOD-BRT` | BRT | `BRT (Blue/Red Bus)` | Semi-formal, dedicated lanes, Cowry Card ticketing. |
        | `MOD-KOROPE` | Korope | `Korope (Mini-bus)` | Short-hop feeders, fixed-route, cash-only. |
        | `MOD-KEKE` | Keke Marwa | `Keke (Tricycle)` | Last-mile community entry, low capacity. |
        | `MOD-LMRT` | Lagos Rail | `LMRT Rail Line` | Fixed-schedule, grade-separated, terminal ticketing. |

### 3.3 Epic 3: Fare Estimation & Temporal Volatility Engine
*   **FR-3.1: Layered Fare Matrix Calculation**
    *   Fares must not display as flat numbers. They must render as a bounding range:
        $$\text{Fare}_{\text{Display}} = [\text{Fare}_{\text{Base Min}} \times F_{\text{temporal}}, \text{Fare}_{\text{Base Max}} \times F_{\text{temporal}}]$$
    *   The total route summation must combine these ranges and present a cumulative estimate prominently at the top of the route view component.
*   **FR-3.2: Temporal Adjustment Engine**
    *   The application must query the system clock of the client machine to apply a multiplier ($F_{\text{temporal}}$) based on predefined Lagos peak intervals:
        *   `Morning Peak` (06:30 - 09:30 WAT): Multiplier `1.4x` on outbound-to-island corridors.
        *   `Evening Peak` (16:30 - 20:30 WAT): Multiplier `1.5x` on outbound-to-mainland corridors.
        *   `Off-Peak` (All other times): Multiplier `1.0x`.

---

## 4. Technical Architecture & Engineering Specifications

### 4.1 System Architecture Diagram
```
    +-----------------------------------------------------------+
    |                      Client Layer                         |
    |  - Progressive Web App (PWA) / Vanilla HTML5/CSS3/JS     |
    |  - LocalStorage / Cache Storage API                       |
    +-----------------------------------------------------------+
                                 |
                                 | HTTPS / JSON
                                 v
    +-----------------------------------------------------------+
    |                    Application Layer                      |
    |  - Node.js (Fastify Framework) / Edge-deployed (Vercel)   |
    |  - Routing Engine: Custom Directed Acyclic Graph (DAG)     |
    +-----------------------------------------------------------+
                                 |
                                 | Local Memory / Disk I/O
                                 v
    +-----------------------------------------------------------+
    |                     Data Layer                            |
    |  - Network Transit Graph: Pre-compiled JSON Static Matrix |
    |  - No-SQL Cache Storage (Redis for runtime modifiers)     |
    +-----------------------------------------------------------+
```

### 4.2 Data Storage Strategy & Network Minimization
To ensure the performance goals are met without relying on costly global mapping APIs (such as Google Directions API or Mapbox) which lack informal Lagos transit routes, the system utilizes a pre-compiled **Static Network Transit Graph** written directly into a compressed, index-optimized JSON matrix file. 

This graph treats every major Lagos transit hub as a vertex ($V$) and every point-to-point vehicle route as a directed edge ($E$) containing explicit instructions and pricing metadata.

### 4.3 Data Schema Blueprint (Core Entities)

#### 4.3.1 Network Node Definition (`nodes.json`)
```json
{
  "nodes": [
    {
      "node_id": "NODE-IKEJA-ALONG-01",
      "display_name": "Ikeja Along Bus Stop",
      "colloquial_aliases": ["Under Bridge Ikeja", "Along"],
      "coordinates": {
        "latitude": 6.5942,
        "longitude": 3.3414
      },
      "landmark_context": "Located directly under the pedestrian bridge, facing the railway line on the Agege Motor Road."
    },
    {
      "node_id": "NODE-OSHODI-TERM3-03",
      "display_name": "Oshodi Interchange Terminal 3",
      "colloquial_aliases": ["Oshodi Terminal", "New Oshodi Park"],
      "coordinates": {
        "latitude": 6.5544,
        "longitude": 3.3444
      },
      "landmark_context": "Inside the gated concrete terminal structure, ticketing boots are arranged by bay numbers."
    }
  ]
}
```

#### 4.3.2 Directed Transit Adjacency Matrix (`routes.json`)
```json
{
  "transit_graph": {
    "origin_node_id": "NODE-IKEJA-ALONG-01",
    "destination_node_id": "NODE-OBALENDE-TERM-01",
    "calculated_alternatives": [
      {
        "alternative_id": "ALT-IKJ-OBA-01",
        "ranking_score": 1,
        "aggregate_fare_min": 1000,
        "aggregate_fare_max": 1500,
        "total_estimated_duration_minutes": 55,
        "legs": [
          {
            "step_index": 1,
            "origin_node": "NODE-IKEJA-ALONG-01",
            "destination_node": "NODE-OSHODI-TERM3-03",
            "modality": "MOD-DANFO",
            "boarding_blueprint": "Walk to the roadside directly beneath the concrete flyover pedestrian bridge. Look for conductors shouting 'Oshodi straight'. Do not enter moving buses.",
            "pricing": {
              "base_min": 400,
              "base_max": 600,
              "currency": "NGN"
            }
          },
          {
            "step_index": 2,
            "origin_node": "NODE-OSHODI-TERM3-03",
            "destination_node": "NODE-OBALENDE-TERM-01",
            "modality": "MOD-BRT",
            "boarding_blueprint": "Proceed through Security Gate Alpha into Terminal 3. Approach Loading Bay 4. Ensure your Cowry Card has a minimum balance of NGN 600 or purchase a single-use token at Box 2.",
            "pricing": {
              "base_min": 600,
              "base_max": 900,
              "currency": "NGN"
            }
          }
        ]
      }
    ]
  }
}
```

### 4.4 Algorithmic Routing Logic
The routing engine executes a modified **Dijkstra’s Shortest Path First** algorithm on our Directed Acyclic Graph (DAG) system, substituting distance metrics for a weighted composite cost score ($W$) calculated as follows:

$$W = (T_{\text{est}} \times C_{\text{time}}) + (M_{\text{transfer}} \times C_{\text{switches}}) + (\text{Fare}_{\text{Base Max}} \times C_{\text{cost}})$$

Where $C_{\text{time}}$, $C_{\text{switches}}$, and $C_{\text{cost}}$ are operational priority constants defined by system performance parameters to minimize vehicle changes and prevent excessive fare calculations.

---

## 5. Non-Functional Requirements & Performance Budgets

### 5.1 Performance Budgets
*   **Bundle Size Limits:** Core application shell assets (HTML, CSS, JS) must not exceed `250KB` combined gzipped payload size.
*   **Time To First Byte (TTFB):** Under `200ms` when served via Edge networks.
*   **First Contentful Paint (FCP):** Under `800ms` under standard conditions.
*   **Total Time to Interactive (TTI):** Must settle under `1.5s` on a throttle profiles emulating an entry-level Android device (e.g., Tecno Pop series) on a 3G network layer.

### 5.2 Storage & Offline Capability (PWA Specifications)
*   **Service Worker Architecture:** Implement a Stale-While-Revalidate caching design for all core UI assets and autocomplete node files.
*   **Client Offline Database:** Use browser-native LocalStorage to save the last 5 executed route paths. If a commuter loses cellular coverage inside an underpass or terminal garage, they must retain full visual access to their active step-by-step route instructions.

---

## 6. Detailed User Interface Wireframe Layout (Textual)

```
========================================================================
                       DANFOROUTE APP SHELL (MOBILE)
========================================================================
[=] Menu (Saved Routes, Info)                         [?] Help / Pricing Report
------------------------------------------------------------------------
   
   [ From: Enter starting point... (e.g., Ikeja Along)              ] [x]
     (↓↑ Swap Route Direction)
   [ To:   Enter destination...    (e.g., Obalende Terminal)         ] [x]

   [                           FIND ROUTES                             ]

------------------------------------------------------------------------
ROUTE SEARCH RESULTS FOUND (2 Options)
------------------------------------------------------------------------

● OPTION 1: RECOMMENDED (Fewest Switches)
  [ Total Est: ₦1,000 - ₦1,500 ] | Time: ~55 Mins | Transfers: 1 Switch
  
  ▼ Step 1: Board Danfo (Yellow Bus)
    From: Ikeja Along Bus Stop
    To:   Oshodi Interchange
    Cost: ₦400 - ₦600
    [i] Boarding Guide: Walk to the roadside directly beneath the concrete 
        flyover pedestrian bridge. Look for conductors shouting 
        'Oshodi straight'.
        
  ▼ Step 2: Switch to BRT (Blue Bus)
    From: Oshodi Terminal 3
    To:   Obalende Terminal
    Cost: ₦600 - ₦900
    [i] Boarding Guide: Proceed through Security Gate Alpha into Terminal 3. 
        Approach Loading Bay 4. Ensure your Cowry Card is loaded.

------------------------------------------------------------------------
● OPTION 2: CHEAPEST PATH
  [ Total Est: ₦800 - ₦1,200 ] | Time: ~85 Mins | Transfers: 2 Switches
  (Tap to expand full breakdown...)
========================================================================
```

---

## 7. QA, Validation Criteria & Test Scenarios

### 7.1 Automated Integration Verification
*   **TC-001: Temporal Fare Validation:** Verify that a route queried at `08:00 AM WAT` automatically mutates the pricing vector objects by the defined `1.4x` morning peak variable compared to an identical query executed at `12:00 PM WAT`.
*   **TC-002: Null-Route Graceful Fail:** Queries between disconnected spatial nodes (e.g., mapping a direct bus route from Lagos to an off-grid remote water edge without a ferry connection) must catch the vertex break and deliver an automated structural prompt: *"No direct transit routes found. Consider routing through a major hub like Oshodi or CMS."*

### 7.2 Core Success Metrics (KPI Framework)
*   **Operational Query Latency:** System tracking must verify 95% of database read operations settle below `150ms`.
*   **Input Conversion Rate:** Metric tracking the percentage of application initializations that advance into an explicit click on a route alternative option (Target: `>70%`).
*   **Offline Data Resilience:** Zero structural interface rendering errors when network profiling is forced to native `Offline` state via service worker simulation tools.
