# L.J. SCHOOL OF COMPUTER APPLICATIONS
### LJ University (University with a Difference)

---

# PROJECT DOCUMENTATION
## REACT NATIVE APPLICATION DEVELOPMENT

**Group No.:** IMSC_Sem9_Reg_ReactN_A_Group14  
**Project Title:** NyayaSimplify — AI-Powered Rental Agreement Simplification & Risk Detection Mobile Application  

**Developed By:**  
1. **Aayush Shah** — 22004500210159  
2. **Nikhil Chauhan** — 22004500210031  
3. 

**Under the Guidance of:**  
**Prof. Swati D. Londhe**  

---

<div style="page-break-after: always;"></div>

# L.J. SCHOOL OF COMPUTER APPLICATIONS
### LJ University

## CERTIFICATE

**Enrolment No:** 22004500210259  

This is to certify that **Mr. Kirtan Soni** of Integrated Master of Computer Applications, Semester 9 has satisfactorily completed his **React Native Application Development** project titled **NyayaSimplify** under the supervision of **Prof. Swati D. Londhe**.

<br><br>

| **Internal Guide Name** | **Head of Department & Director** |
| :--- | :--- |
| **Prof. Swati D. Londhe** | **Dr. Alok Manke** |
| Signature: __________________ | Signature: __________________ |

<br>
**Date of Submission:** ___ / ___ / 2026  

---

<div style="page-break-after: always;"></div>

# L.J. SCHOOL OF COMPUTER APPLICATIONS
### LJ University

## CERTIFICATE

**Enrolment No:** 22004500210031  

This is to certify that **Mr. Nikhil Chauhan** of Integrated Master of Computer Applications, Semester 9 has satisfactorily completed his **React Native Application Development** project titled **NyayaSimplify** under the supervision of **Prof. Swati D. Londhe**.

<br><br>

| **Internal Guide Name** | **Head of Department & Director** |
| :--- | :--- |
| **Prof. Swati D. Londhe** | **Dr. Alok Manke** |
| Signature: __________________ | Signature: __________________ |

<br>
**Date of Submission:** ___ / ___ / 2026  

---

<div style="page-break-after: always;"></div>

# L.J. SCHOOL OF COMPUTER APPLICATIONS
### LJ University

## CERTIFICATE

**Enrolment No:** 22004500210159  

This is to certify that **Mr. Aayush Shah** of Integrated Master of Computer Applications, Semester 9 has satisfactorily completed his **React Native Application Development** project titled **NyayaSimplify** under the supervision of **Prof. Swati D. Londhe**.

<br><br>

| **Internal Guide Name** | **Head of Department & Director** |
| :--- | :--- |
| **Prof. Swati D. Londhe** | **Dr. Alok Manke** |
| Signature: __________________ | Signature: __________________ |

<br>
**Date of Submission:** ___ / ___ / 2026  

---

<div style="page-break-after: always;"></div>

# Table of Contents

1. **Introduction** .......................................................................................................... 1
   - 1.1 Existing System ............................................................................................... 1
   - 1.2 Need for the New System ................................................................................ 1
   - 1.3 Objective of the Application ............................................................................ 2
   - 1.4 Problem Definition ........................................................................................... 2
   - 1.5 React Native Mobile App Overview .................................................................. 2
   - 1.6 Project Scope .................................................................................................. 3
   - 1.7 Assumptions & Constraints ............................................................................. 3
   - 1.8 Advantages & Limitations ................................................................................ 4
2. **Requirement Analysis** ........................................................................................... 5
   - 2.1 Functional Requirements ................................................................................. 5
   - 2.2 Non-Functional Requirements .......................................................................... 5
   - 2.3 Targeted Users ................................................................................................ 6
3. **React Native Architecture & Design** ...................................................................... 7
   - 3.1 App Architecture & Layered Design ................................................................. 7
   - 3.2 Component Hierarchy & UI Tree Flow .............................................................. 8
   - 3.3 State Management & Hooks Architecture ...................................................... 12
   - 3.4 Navigation Design (Expo Router & React Navigation) .................................... 13
   - 3.5 Folder Structure .............................................................................................. 14
4. **UI & Component Design** ...................................................................................... 15
   - 4.1 Stateless / Presentational Components ......................................................... 15
   - 4.2 Stateful / Container Components .................................................................... 16
   - 4.3 Layout Components & Flexbox System ........................................................... 17
   - 4.4 Custom Reusable Components ...................................................................... 18
   - 4.5 Responsive UI & Accessibility ......................................................................... 19
   - 4.6 Theme & Design System Tokens .................................................................... 20
5. **Development & Implementation** ........................................................................... 21
   - 5.1 TypeScript & React Native Core Concepts .................................................... 21
   - 5.2 Form Validation & User Inputs ......................................................................... 22
   - 5.3 Asynchronous API Integration & Polling ......................................................... 23
   - 5.4 JSON Parsing & Data Serialization ................................................................. 24
   - 5.5 Local Storage & Offline Persistence ............................................................... 24
   - 5.6 Error Handling & Boundary Defense ............................................................... 25
6. **Device & Platform Features** ................................................................................. 26
   - 6.1 Camera & Document Picker Integration .......................................................... 26
   - 6.2 Permissions Management .............................................................................. 26
   - 6.3 Geolocation & Sensors (Notary Finder) ........................................................... 27
7. **Backend / Database Architecture** ....................................................................... 28
   - 7.1 Backend Microservice Overview ..................................................................... 28
   - 7.2 Session & Document State Persistence ......................................................... 28
   - 7.3 Frontend-Backend Data Schemas ................................................................... 29
   - 7.4 API Endpoints Specification ............................................................................ 30
8. **Testing** ................................................................................................................. 31
   - 8.1 Component & UI Testing ................................................................................. 31
   - 8.2 Unit Testing .................................................................................................... 31
   - 8.3 Integration Testing .......................................................................................... 32
   - 8.4 Test Cases Matrix ........................................................................................... 33
9. **Agile Documentation** ........................................................................................... 35
   - 9.1 Project Charter ................................................................................................ 35
   - 9.2 Sprint Planning ............................................................................................... 36
   - 9.3 User Stories .................................................................................................... 37
   - 9.4 Sprint Backlog ................................................................................................. 38
   - 9.5 Test Plan ......................................................................................................... 39
   - 9.6 Burn-down Chart ............................................................................................. 40
10. **Application Output** ............................................................................................ 41
   - 10.1 Application Screenshots (Placeholders) ........................................................ 41
   - 10.2 Application Navigation & User Flow .............................................................. 46
11. **Deployment** ....................................................................................................... 48
   - 11.1 APK Generation & EAS Build Pipeline ........................................................... 48
   - 11.2 Key Dependencies & Libraries ...................................................................... 49
   - 11.3 Minimum System Requirements .................................................................... 49
12. **Proposed Enhancements** ................................................................................... 50
13. **Conclusion** ......................................................................................................... 51
14. **Bibliography / References** ................................................................................. 52

---

<div style="page-break-after: always;"></div>

# 1. Introduction

In modern urban environments, residential tenancy agreements govern the fundamental housing rights of millions of individuals, students, and relocating families. However, standard lease agreements are drafted using convoluted legal terminology, ambiguous covenants, and archaic phrasing. Crucial tenant obligations—such as security deposit forfeitures, arbitrary landlord inspection rights, and punitive termination notice periods—are frequently concealed within pages of fine print.

**NyayaSimplify** is a cross-platform mobile application developed with **React Native** and **Expo** that empowers tenants to independently audit, comprehend, and navigate residential rental agreements. By pairing an intuitive mobile interface with camera-based scanning, automated risk visualizers, demographic reading toggles, and conversational document interrogation, NyayaSimplify democratizes legal comprehension for the everyday citizen.

### 1.1 Existing System

In the existing tenancy landscape, tenants rely on fragmented and manual workflows:
- **Manual Physical Verification:** Tenants read multi-page printed contracts line-by-line. Non-lawyers consistently miss legal implications such as unilateral termination covenants, hidden society maintenance burdens, or non-refundable deposit terms.
- **Formal Legal Counsel:** Retaining an advocate to review an 11-month residential lease is economically unfeasible for average tenants, typically costing between ₹2,000 and ₹10,000.
- **Generic AI Chatbots (ChatGPT / Gemini Mobile):** While general chatbots can simplify pasted text, doing so requires laborious copying and pasting on mobile screens. Furthermore, standard chatbots lack color-coded risk cards, fail to cite clause numbers directly, and lack localized utility tools such as stamp duty calculation or notary office discovery.

### 1.2 Need for the New System

A dedicated mobile solution is necessary to provide:
- **Friction-Free "Point-and-Scan" Ingestion:** Real-time document capture using the mobile device camera with alignment guides, removing the friction of manual text entry.
- **Instant Visual Risk Hierarchy:** Color-coded badges (`CRITICAL RISK` in red, `MODERATE CONCERN` in amber, `STANDARD / SAFE` in green) enabling users to gauge agreement safety in seconds.
- **Multi-Tier Comprehension Modes:** Dynamic rendering of legal clauses simplified across three reading levels: **Teen** (no jargon, simple analogies), **Adult** (everyday consumer language), and **Senior Citizen** (high clarity, low cognitive load).
- **Statutory & Regional Ecosystem:** Direct access to localized compliance tools, including the Gujarat Stamp Act calculator and nearby registered notary discovery.

### 1.3 Objective of the Application

The primary objectives of the NyayaSimplify mobile application are to:
1. Deliver a responsive, fluid mobile client built on React Native 0.86, React 19, and Expo SDK 57.
2. Provide seamless document ingestion via `expo-camera` with live document edge framing and `expo-document-picker` for multi-page PDF imports.
3. Establish a resilient asynchronous API communication layer with polling mechanisms to handle multi-stage document processing smoothly.
4. Render an interactive Results Dashboard featuring an overall contract **Safety Score** ($0\text{--}100$) and categorized risk cards.
5. Provide a conversational Grounded Chat interface where tenants can ask natural-language questions and receive answers strictly tied to source clauses.
6. Provide an offline-first history store using `AsyncStorage` allowing users to review previously analyzed contracts without network access.

### 1.4 Problem Definition

To design and develop a production-ready React Native mobile application that allows tenants to photograph or upload residential rental agreements, automatically triggers backend ML processing, presents structured risk-rated clauses with demographic reading toggles, enables grounded interactive document Q&A, and assists users with statutory stamp duty and notary compliance.

### 1.5 React Native Mobile App Overview

The NyayaSimplify mobile client comprises five core feature pillars:
1. **Document Ingestion Suite:** Camera scanning with real-time edge guides, multi-page image capture reel, and PDF document importing.
2. **Analysis Progress Visualizer:** Multi-stage animated polling screen keeping users engaged while backend computer vision and ML pipelines run.
3. **Interactive Results Dashboard:** Executive safety scoring, risk count pills, category filtering, and collapsible clause detail cards.
4. **Demographic Mode Switcher:** Three-way segmented switch on every clause (`Teen` | `Adult` | `Senior`) dynamically adjusting typography, wording, and contrast.
5. **Conversational In-Doc Assistant:** Grounded chat screen with suggested question chips and interactive clause citation pills.
6. **Statutory Utilities:** Interactive Gujarat Stamp Act 1958 calculator and GPS-driven nearby registered notary locator.

### 1.6 Project Scope

- **Target Platforms:** Android (min SDK 24, target SDK 34) and iOS (iOS 15.0+).
- **Primary Audience:** Tenants, university students, young professionals, relocating families, and senior citizens across India (with specialized statutory logic for Gujarat).
- **Functional Scope:** Document scanning, cloud analysis orchestration, visual risk presentation, plain-language translation, grounded chat, stamp duty estimation, and offline caching.

### 1.7 Assumptions & Constraints

**Assumptions:**
- The user's device possesses a working camera with autofocus and resolution $\ge 8\text{ MP}$.
- The device maintains an active internet connection during initial document processing and chat interactions.
- Uploaded contracts are residential lease or Leave & License agreements.

**Constraints:**
- Client-side document upload payload size bounded to $\le 10\text{ MB}$.
- UI execution must maintain consistent 60 FPS transitions without thread stutter on mid-range Android hardware.

### 1.8 Advantages & Limitations

**Advantages:**
- **Zero-Typing Experience:** Ingests printed multi-page contracts via camera in seconds.
- **At-a-Glance Safety Score:** Enables tenants to evaluate contract fairness before signing.
- **Strictly Grounded Chat:** Chatbot answers cite verified contract clauses, preventing AI hallucinations.
- **Offline Availability:** Previously analyzed contracts remain fully readable offline.

**Limitations:**
- **No Formal Legal Representation:** The app serves an educational and risk-flagging function; it cannot represent tenants in judicial proceedings.
- **Lighting Sensitivity:** Low-light or blurry camera captures degrade OCR performance.

---

<div style="page-break-after: always;"></div>

# 2. Requirement Analysis

### 2.1 Functional Requirements

- **FR-01: Document Camera Capture:** Access device camera via `expo-camera`, render alignment guide rectangle, and capture high-resolution contract images.
- **FR-02: PDF Document Upload:** Enable users to pick digital or scanned PDF files up to 10MB using `expo-document-picker`.
- **FR-03: Asynchronous Status Polling:** Transmit documents via multipart HTTP POST to `/v1/documents` and poll `/v1/documents/{id}` at 1-second intervals until processing concludes.
- **FR-04: Executive Safety Scoring:** Compute and display an overall agreement Safety Score from 0 to 100 based on the ratio of safe versus risky covenants.
- **FR-05: Category & Severity Filtering:** Allow users to filter analyzed clauses by risk level (`All`, `Critical`, `Caution`, `Safe`) or covenant type (`Rent`, `Deposit`, `Termination`, etc.).
- **FR-06: Demographic Persona Toggle:** Provide a 3-way segmented control switching between `Teen`, `Adult`, and `Senior` simplifications dynamically.
- **FR-07: Interactive Grounded Chat:** Enable conversational Q&A against the active document with suggested query chips and clickable clause citations.
- **FR-08: Statutory Gujarat Stamp Duty Calculator:** Calculate mandatory stamp duty and registration fees under the Gujarat Stamp Act 1958 Article 30/30A based on monthly rent and deposit.
- **FR-09: Notary Office Locator:** Utilize `expo-location` and Google Places API to render nearby registered notary offices on an interactive map.
- **FR-10: Document History & Local Caching:** Persist analyzed contracts in device `AsyncStorage` with search, view, and deletion capabilities.

### 2.2 Non-Functional Requirements

- **NFR-01: Responsiveness & Framerate:** Maintain consistent 60 FPS UI transitions using React Native Reanimated and hardware-accelerated layouts.
- **NFR-02: Network Resilience:** Gracefully handle dropped connections with exponential backoff and user-facing retry snackbars.
- **NFR-03: Accessibility (WCAG 2.1 AA):** Ensure touch targets meet minimum $48 \times 48\text{ dp}$ dimensions and color contrast exceeds $4.5:1$, with dynamic scaling for Senior Citizen mode.
- **NFR-04: App Bundle Optimization:** Production release APK size bounded under 25MB through Hermes bytecode precompilation.

### 2.3 Targeted Users

| User Type | Mobile Application Role | Primary Workflows |
| :--- | :--- | :--- |
| **Students & Young Renters** | First-time renters unfamiliar with legal norms. | Scans 11-month lease; toggles Teen mode; checks security deposit forfeiture clauses in chat. |
| **Relocating Working Professionals** | Signing agreements in unfamiliar Indian cities. | Audits notice period and lock-in covenants; calculates Gujarat stamp duty to verify stamp paper value. |
| **Senior Citizens** | Tenants seeking clear, low-friction contract comprehension. | Reads Senior mode high-contrast text; reviews maintenance responsibilities and landlord inspection rules. |
| **Property Advocates & Legal Aid** | Preliminary triage of tenant lease disputes. | Reviews color-coded risk cards to identify unlawful clauses in under 10 seconds. |

---

<div style="page-break-after: always;"></div>

# 3. React Native Architecture & Design

### 3.1 App Architecture & Layered Design

The NyayaSimplify mobile client follows a clean, decoupled four-layer architecture:

```
+----------------------------------------------------------------------------------------------------+
|                                  PRESENTATION LAYER (Screens & UI)                                 |
|  HomeScreen, ScanScreen, ProcessingScreen, ResultsScreen, ClauseDetailScreen, ChatScreen, Settings |
+----------------------------------------------------------------------------------------------------+
                                                  │
                                                  ▼
+----------------------------------------------------------------------------------------------------+
|                                COMPONENT LAYER (Reusable Widgets)                                  |
|     ClauseCard, RiskBadge, ComprehensionToggle, PressableScale, HeaderBar, StatItem, ActionButton  |
+----------------------------------------------------------------------------------------------------+
                                                  │
                                                  ▼
+----------------------------------------------------------------------------------------------------+
|                               STATE & HOOKS LAYER (Business Logic)                                 |
|          DocumentContext, ThemeContext, useDocumentAnalysis, useLocation, useNetworkStatus         |
+----------------------------------------------------------------------------------------------------+
                                                  │
                                                  ▼
+----------------------------------------------------------------------------------------------------+
|                                SERVICE & DATA LAYER (Network & Cache)                              |
|           apiClient (Axios), documentService, storageService (AsyncStorage), Google Places API      |
+----------------------------------------------------------------------------------------------------+
```

- **Presentation Layer:** Built with Expo Router and React Navigation. Screens are purely presentational and delegate side-effects to custom hooks.
- **Component Layer:** Modular, atomic UI widgets encapsulating styling, accessibility, and micro-animations.
- **State & Hooks Layer:** Global state managed via React Context API (`DocumentContext`); asynchronous operations encapsulated in custom hooks.
- **Service Layer:** Axios HTTP client with request/response interceptors, centralized error parsing, and local persistence abstractions.

### 3.2 Component Hierarchy & UI Tree Flow

The comprehensive React Native component hierarchy illustrates the component tree and navigation data flow:

```
<RootLayout> (app/_layout.tsx)
 │
 ├── <ThemeProvider> (Dark / Light Theme Context)
 └── <DocumentProvider> (Active Analysis State & History Store)
      │
      ├── <StatusBar>
      └── <Stack> (Expo Router Stack Navigator)
           │
           ├── <TabsLayout> (app/(tabs)/_layout.tsx)
           │    │
           │    ├── [Tab 1: Home] (app/(tabs)/index.tsx -> screens/home.tsx)
           │    │    └── <SafeAreaView>
           │    │         └── <ScrollView>
           │    │              ├── <HomeHeader>
           │    │              │    ├── <LogoMark>
           │    │              │    └── <NotificationBell>
           │    │              ├── <HeroBanner>
           │    │              │    ├── <Text: "Scan Your Rental Agreement">
           │    │              │    └── <PressableScale: "Start Scanning">
           │    │              ├── <QuickActionGrid>
           │    │              │    ├── <ActionCard: "Scan Document" (Camera)>
           │    │              │    ├── <ActionCard: "Upload PDF" (Picker)>
           │    │              │    ├── <ActionCard: "Duty Calculator">
           │    │              │    └── <ActionCard: "Find Notary">
           │    │              └── <RecentScansSection>
           │    │                   └── <FlatList: RecentContractItems>
           │    │
           │    ├── [Tab 2: History] (app/(tabs)/history.tsx -> screens/history.tsx)
           │    │    └── <SafeAreaView>
           │    │         ├── <SearchBar>
           │    │         └── <FlatList: DocumentHistoryCards>
           │    │              └── <HistoryCardItem>
           │    │                   ├── <SafetyScorePill>
           │    │                   ├── <ContractMetadata>
           │    │                   └── <DeleteActionButton>
           │    │
           │    └── [Tab 3: Settings] (app/(tabs)/settings.tsx -> screens/settings.tsx)
           │         └── <SafeAreaView>
           │              └── <SectionList>
           │                   ├── <PreferenceItem: "Default Persona" (Teen/Adult/Senior)>
           │                   ├── <ToggleItem: "Dark Mode" (Switch)>
           │                   ├── <LegalDisclaimerCard>
           │                   └── <AppVersionInfo>
           │
           ├── [Screen: Scan] (app/scan.tsx)
           │    └── <View style={StyleSheet.absoluteFill}>
           │         ├── <CameraView> (expo-camera)
           │         │    └── <View: OverlayMask>
           │         │         ├── <HeaderControls: FlashToggle, CloseButton>
           │         │         ├── <DocumentAlignmentGuide> (Animated Bounding Box)
           │         │         └── <BottomCaptureBar>
           │         │              ├── <GalleryPickerButton> (expo-image-picker)
           │         │              ├── <ShutterButton> (Animated Capture Ring)
           │         │              └── <PDFUploadButton> (expo-document-picker)
           │         └── <ThumbnailCaptureReel> (Multi-Page Previews)
           │
           ├── [Screen: Processing] (app/processing.tsx -> screens/processing.tsx)
           │    └── <SafeAreaView>
           │         └── <CenterContainer>
           │              ├── <ActivityIndicator / LottieRadarAnimation>
           │              ├── <Text: "Analyzing Agreement...">
           │              ├── <StageProgressIndicator>
           │              │    ├── <Step: "Image Deskew & Filtering" (Completed)>
           │              │    ├── <Step: "Extracting Text (OCR)" (Completed)>
           │              │    ├── <Step: "Segmenting Clauses" (Active)>
           │              │    └── <Step: "Assessing Tenant Risks" (Pending)>
           │              └── <CancelProcessingButton>
           │
           ├── [Screen: Results] (app/results.tsx -> screens/results.tsx)
           │    └── <SafeAreaView>
           │         ├── <ResultsHeader>
           │         │    ├── <BackButton>
           │         │    └── <ShareExportButton>
           │         └── <FlatList: AnalyzedClauses>
           │              ├── ListHeaderComponent:
           │              │    ├── <SafetyScoreGauge score={82}>
           │              │    ├── <RiskSummaryRow>
           │              │    │    ├── <RiskCountPill type="risky" count={2} />
           │              │    │    ├── <RiskCountPill type="caution" count={4} />
           │              │    │    └── <RiskCountPill type="safe" count={12} />
           │              │    └── <CategoryFilterScroll>
           │              │         └── <FilterChip label="All" />
           │              └── renderItem:
           │                   └── <ClauseCard clause={item}>
           │                        ├── <ClauseHeader>
           │                        │    ├── <ClauseNumberText>
           │                        │    ├── <ClauseCategoryBadge>
           │                        │    └── <RiskBadge severity="RISKY" />
           │                        ├── <SimplifiedTextPreview>
           │                        └── <ExpandDetailsChevron>
           │
           ├── [Screen: Clause Detail] (app/clause-detail.tsx -> screens/clauseDetail.tsx)
           │    └── <SafeAreaView>
           │         └── <ScrollView>
           │              ├── <DetailHeader clause={item} />
           │              ├── <ComprehensionToggle mode={activeMode} onChange={setMode} />
           │              ├── <SimplifiedTextCard mode={activeMode}>
           │              │    └── <DynamicText fontSize={mode === 'senior' ? 18 : 15}>
           │              ├── <RiskAnalysisCallout severity="RISKY">
           │              │    ├── <Text: "Why this is risky:">
           │              │    ├── <Text: risk_reason>
           │              │    ├── <Text: "Potential consequence:">
           │              │    └── <Text: consequence>
           │              └── <VerbatimLegalTextSection>
           │                   └── <CollapsibleLegalText text={original_clause} />
           │
           ├── [Screen: Chat] (app/chat.tsx -> screens/chat.tsx)
           │    └── <SafeAreaView>
           │         ├── <ChatHeader documentTitle="3-BHK Lease Agreement" />
           │         ├── <SuggestedQuestionsScroll>
           │         │    ├── <QuestionChip text="What is my notice period?" />
           │         │    ├── <QuestionChip text="When is rent due?" />
           │         │    └── <QuestionChip text="Can landlord enter anytime?" />
           │         ├── <FlatList: ChatMessages>
           │         │    └── <MessageBubble role="user" | "assistant">
           │         │         ├── <MessageText>
           │         │         └── <CitationChipsContainer>
           │         │              └── <PressableCitationChip clauseId={4} />
           │         └── <KeyboardAvoidingView>
           │              └── <ChatInputBar>
           │                   ├── <TextInput placeholder="Ask about this lease..." />
           │                   └── <SendButton onPress={handleSend} />
           │
           └── [Screen: Statutory Checklist] (app/checklist.tsx -> screens/checklist.tsx)
                └── <SafeAreaView>
                     └── <ScrollView>
                          ├── <StampDutyCalculatorCard>
                          │    ├── <TextInput: Monthly Rent (₹)>
                          │    ├── <TextInput: Advance Deposit (₹)>
                          │    ├── <Picker: Duration (Months)>
                          │    └── <DutyBreakdownTable: Stamp Paper ₹700, Reg ₹1,000>
                          ├── <ComplianceChecklistSection>
                          │    ├── <ChecklistItem: "Police Verification" status="PENDING" />
                          │    ├── <ChecklistItem: "e-Stamp Certificate" status="VERIFIED" />
                          │    └── <ChecklistItem: "Society NOC" status="ACTION_REQUIRED" />
                          └── <NearbyNotaryMapCard>
                               ├── <MapView: User Location & Notary Pins>
                               └── <NotaryContactCard>
```

### 3.3 State Management & Hooks Architecture

NyayaSimplify uses React Context API for global state combined with custom domain hooks:

- **`DocumentContext`:** Stores active analyzed document, loading status, active persona mode (`teen`, `adult`, `senior`), and cached document list.
- **`useDocumentAnalysis`:** Custom hook orchestrating document uploading, polling loops, cancellation, and error handling:
  ```typescript
  export const useDocumentAnalysis = () => {
    const [status, setStatus] = useState<AnalysisStatus>('idle');
    const [stage, setStage] = useState<string>('');
    const [result, setResult] = useState<DocumentAnalysisResult | null>(null);

    const analyzeDocument = async (fileUri: string, mimeType: string) => {
      setStatus('uploading');
      const { document_id } = await apiService.uploadDocument(fileUri, mimeType);
      
      setStatus('processing');
      const pollTimer = setInterval(async () => {
        const response = await apiService.checkStatus(document_id);
        setStage(response.stage);
        if (response.status === 'done') {
          clearInterval(pollTimer);
          setResult(response.result);
          setStatus('completed');
          await storageService.saveDocument(response.result);
        } else if (response.status === 'failed') {
          clearInterval(pollTimer);
          setStatus('error');
        }
      }, 1000);
    };

    return { analyzeDocument, status, stage, result };
  };
  ```

### 3.4 Navigation Design (Expo Router & React Navigation)

The navigation structure utilizes **Expo Router** with strict file-based routing:
- **Tab Navigation (`app/(tabs)/_layout.tsx`):** Persistent bottom navigation with 3 tabs: **Home**, **History**, and **Settings**.
- **Native Stack Navigation (`app/_layout.tsx`):** Card-style stack transitions for sub-screens:
  - `scan`: Full-screen modal presentation.
  - `processing`: Modal screen with disabled back-gesture during uploads.
  - `results`: Standard push transition.
  - `clause-detail`: Push navigation passing `clauseId` via search parameters.
  - `chat`: Interactive conversational stack view with keyboard avoidance.
  - `checklist`: Push transition for statutory compliance tools.

### 3.5 Folder Structure

```
nyaya-simplify/
├── app/                      # Expo Router File-Based Routing
│   ├── (tabs)/
│   │   ├── _layout.tsx       # Bottom Tab Navigator
│   │   ├── index.tsx         # Home Tab Entry Point
│   │   ├── history.tsx       # Document History Tab
│   │   └── settings.tsx      # User Preferences Tab
│   ├── _layout.tsx           # Root Stack Navigator & Context Providers
│   ├── chat.tsx              # Grounded Q&A Conversational Screen
│   ├── checklist.tsx         # Statutory Checklist & Duty Calculator
│   ├── clause-detail.tsx     # Full Clause View & Persona Switcher
│   ├── processing.tsx        # Asynchronous Polling Screen
│   ├── results.tsx           # Contract Results & Safety Dashboard
│   └── scan.tsx              # Camera Capture & Document Picker
├── components/               # Reusable Atomic & Layout Components
│   ├── ClauseCard.tsx        # Collapsible Clause Card with Badges
│   ├── ComprehensionToggle.tsx # 3-Way Demographic Persona Switcher
│   ├── PressableScale.tsx    # Reanimated Micro-Interaction Wrapper
│   └── RiskBadge.tsx         # Color-Coded Risk Severity Indicator
├── constants/
│   ├── Colors.ts             # Design System Color Tokens (Dark & Light)
│   └── Typography.ts         # Type Scales, Font Weights & Spacing
├── contexts/
│   ├── DocumentContext.tsx   # Active Contract & History Context
│   └── ThemeContext.tsx      # Dark / Light Theme Mode Provider
├── hooks/
│   ├── useDocumentAnalysis.ts # Polling & API Orchestration Hook
│   └── useNotaryLocator.ts   # Geolocation & Places API Hook
├── screens/                  # Pure Screen Components
│   ├── chat.tsx
│   ├── checklist.tsx
│   ├── clauseDetail.tsx
│   ├── history.tsx
│   ├── home.tsx
│   ├── processing.tsx
│   ├── results.tsx
│   └── settings.tsx
├── services/
│   ├── api.ts                # Domain-Specific API Services
│   └── apiClient.ts          # Central Axios Instance with Interceptors
├── types/
│   └── index.ts              # TypeScript Interfaces & Enums
├── app.json                  # Expo Project Configuration & Permissions
├── package.json              # Project Dependencies & Scripts
└── tsconfig.json             # TypeScript Compiler Options
```

---

<div style="page-break-after: always;"></div>

# 4. UI & Component Design

### 4.1 Stateless / Presentational Components

- **`RiskBadge` (`components/RiskBadge.tsx`):** Renders a rounded pill with icon and text reflecting risk severity (`CRITICAL RISK` in crimson red `#EF4444`, `MODERATE CONCERN` in amber `#F59E0B`, `STANDARD / SAFE` in emerald green `#10B981`).
- **`ComprehensionToggle` (`components/ComprehensionToggle.tsx`):** A three-way segmented pill selector switching between `Teen`, `Adult`, and `Senior`. Displays active sliding background indicator.
- **`StatItem`:** Lightweight presentation cell rendering numerical metrics (e.g., "12 Safe", "4 Caution", "2 Risky") with color accents.
- **`HeaderBar`:** Reusable navigation header with back button, screen title, and optional contextual action icon.

### 4.2 Stateful / Container Components

- **`ScanScreen` (`screens/scan.tsx`):** Manages camera permissions, flash mode, camera lens toggle (front/back), multi-page image buffer reel, and orientation sensors.
- **`ProcessingScreen` (`screens/processing.tsx`):** Listens to active polling stage, calculates progress percentage, and renders animated Lottie radar and status messages.
- **`ResultsScreen` (`screens/results.tsx`):** Manages active category filter chips, search input queries, and renders the virtualized `FlatList` of clauses.
- **`ClauseCard` (`components/ClauseCard.tsx`):** Manages local expanded/collapsed view state, displaying summary badges initially and expanding to show risk rationale on tap.
- **`ChatScreen` (`screens/chat.tsx`):** Manages conversational message array, input text state, loading indicators, and citation chip navigation.

### 4.3 Layout Components & Flexbox System

- **`SafeAreaView`:** Ensures UI content adapts to device notches, status bars, and home indicator bars across iOS and Android devices.
- **`FlatList`:** Used for high-performance virtualized rendering of contract clause lists and chat message histories, configured with `initialNumToRender={8}` and `windowSize={5}` to prevent memory bloat.
- **`KeyboardAvoidingView`:** Dynamically shifts chat input components when the software keyboard appears (`behavior={Platform.OS === 'ios' ? 'padding' : 'height'}`).

### 4.4 Custom Reusable Components

#### `PressableScale` (`components/PressableScale.tsx`)
A micro-interaction component wrapping React Native's `Pressable` with `react-native-reanimated`. Provides tactile, Spring-physics feedback ($0.96\times$ scale) on user touch:

```typescript
import React from 'react';
import { Pressable, PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const PressableScale: React.FC<PressableProps> = ({ children, style, ...props }) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...props}
      style={[style, animatedStyle]}
      onPressIn={() => (scale.value = withSpring(0.96))}
      onPressOut={() => (scale.value = withSpring(1))}
    >
      {children}
    </AnimatedPressable>
  );
};
```

### 4.5 Responsive UI & Accessibility

- **Dynamic Typography Scaling:** Fonts adapt using React Native's `PixelRatio` and support system-level accessibility font size multipliers.
- **Senior Citizen Mode Accessibility:** When `Senior` persona is active, the app automatically increases base font size from $15\text{ pt}$ to $18\text{ pt}$, widens line heights to $1.6\times$, and boosts contrast ratios to $> 7:1$ (WCAG AAA).

### 4.6 Theme & Design System Tokens

Colors and tokens are declared in `constants/Colors.ts`:

| Token Name | Light Theme Hex | Dark Theme Hex | Usage |
| :--- | :--- | :--- | :--- |
| `primary` | `#1E3A8A` | `#3B82F6` | Primary buttons, active tabs, brand headers. |
| `background` | `#F8FAFC` | `#0F172A` | Screen base background canvas. |
| `surface` | `#FFFFFF` | `#1E293B` | Card containers, bottom sheets, navigation bars. |
| `riskSafe` | `#10B981` | `#059669` | Safe / Standard covenant badge and icons. |
| `riskCaution` | `#F59E0B` | `#D97706` | Cautionary / Ambiguous covenant indicator. |
| `riskCritical` | `#EF4444` | `#DC2626` | High-risk covenant warning and alert banners. |
| `textPrimary` | `#0F172A` | `#F8FAFC` | Primary headings, clause text, active labels. |
| `textSecondary` | `#64748B` | `#94A3B8` | Subtitles, timestamps, metadata labels. |

---

<div style="page-break-after: always;"></div>

# 5. Development & Implementation

### 5.1 TypeScript & React Native Core Concepts

- **Strict Type Safety:** All API payloads, navigation routes, and component props are strictly typed using TypeScript interfaces (`types/index.ts`).
- **Custom Hooks:** Business logic, geolocation querying, and async polling are decoupled from UI components into reusable hooks.
- **Component Decomposition:** Screens act as pure state conductors; rendering is partitioned into small, testable stateless functional components.

### 5.2 Form Validation & User Inputs

- **Stamp Duty Calculator Inputs:** Rent amount and deposit fields enforce numeric keyboard types (`keyboardType="numeric"`), prevent negative values, and validate duration boundaries ($1\text{--}60$ months).
- **Chat Input Bar:** Restricts submission of empty strings or whitespace queries; disables send button during pending network queries.

### 5.3 Asynchronous API Integration & Polling

The mobile application communicates with the FastAPI backend using an **Axios** client configured with timeout interceptors and base URL switching (`services/apiClient.ts`):

```typescript
import axios from 'axios';
import { Platform } from 'react-native';

const BASE_URL = Platform.select({
  android: 'http://10.0.2.2:8000', // Android Emulator Host Loopback
  ios: 'http://localhost:8000',
  default: 'http://192.168.1.100:8000', // Physical Device LAN IP
});

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Accept': 'application/json' },
});

// Multipart file upload
export const uploadContractDocument = async (uri: string, mimeType: string) => {
  const formData = new FormData();
  formData.append('file', {
    uri,
    name: uri.split('/').pop() || 'contract.pdf',
    type: mimeType,
  } as any);

  const response = await apiClient.post('/v1/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data; // { document_id, status: "processing", stage: "uploading" }
};
```

### 5.4 JSON Parsing & Data Serialization

All server payloads are serialized via Pydantic on the server and parsed into strongly-typed TypeScript models on the client. Type assertions guard against malformed server objects, and fallback values are applied if optional metadata fields are omitted.

### 5.5 Local Storage & Offline Persistence

NyayaSimplify uses `@react-native-async-storage/async-storage` for offline persistence:
- **`nyaya_user_preferences`:** Stores selected theme mode (`dark` / `light`) and default reading persona (`teen` / `adult` / `senior`).
- **`nyaya_analyzed_documents`:** Stores JSON array of analyzed agreements, allowing users to review previous contracts, safety scores, and risk cards while completely offline.

### 5.6 Error Handling & Boundary Defense

- **Axios Interceptors:** Centralized catch handler intercepts HTTP 422, 500, and timeout errors, converting raw error stacks into human-readable messages.
- **Unmounted Guard Hooks:** Polling intervals automatically cancel upon component unmount, preventing memory leaks and state updates on unmounted screens.

---

<div style="page-break-after: always;"></div>

# 6. Device & Platform Features

### 6.1 Camera & Document Picker Integration

- **`expo-camera`:** Provides real-time camera viewfinder with live document alignment framing guide overlay. Users capture physical lease pages with autofocus and flash controls.
- **`expo-document-picker`:** Enables picking digital PDF files directly from Android storage or Google Drive with MIME-type filtering (`application/pdf`).

### 6.2 Permissions Management

Permissions are configured in `app.json` and declared in `AndroidManifest.xml`:

| Permission | Purpose | Target Version |
| :--- | :--- | :--- |
| `CAMERA` | Live camera scanning of paper lease contracts. | All Android versions |
| `READ_MEDIA_IMAGES` | Gallery image picker for pre-captured contract photos. | Android 13+ (API 33+) |
| `READ_EXTERNAL_STORAGE` | Document picker access for PDF files on older Android. | Android 12 and below |
| `ACCESS_FINE_LOCATION` | Precise GPS coordinates for finding nearby registered notary offices. | All Android versions |
| `INTERNET` | Communication with the backend FastAPI ML microservice. | All Android versions |

### 6.3 Geolocation & Sensors (Notary Finder)

The Notary Finder module integrates `expo-location` to determine the user's geographic coordinates. The coordinates are dispatched to the backend notary proxy endpoint, querying the Google Places API to surface verified notary offices and legal stamp paper vendors within a 5km radius.

---

<div style="page-break-after: always;"></div>

# 7. Backend / Database Architecture

### 7.1 Backend Microservice Overview

The React Native client communicates with a modular **FastAPI** backend microservice. The backend encapsulates OpenCV image preprocessing, Tesseract OCR, PyTorch transformer inference, and FAISS vector search behind a clean REST contract.

### 7.2 Session & Document State Persistence

The client operates on an ephemeral session model. Analysis requests generate a unique `document_id` (UUIDv4). The document session remains valid for 30 minutes, during which conversational chat queries can be dispatched against the active FAISS vector index.

### 7.3 Frontend-Backend Data Schemas

```typescript
export interface ClauseResult {
  clause_id: number;
  clause_number: string;
  original_text: string;
  category: string;
  risk_level: 'safe' | 'caution' | 'risky';
  risk_reason: string;
  consequence: string;
  simplified_teen: string;
  simplified_adult: string;
  simplified_senior: string;
  confidence: number;
}

export interface DocumentAnalysisResult {
  document_id: string;
  total_clauses: number;
  safety_score: number;
  risk_summary: {
    safe: number;
    caution: number;
    risky: number;
  };
  clauses: ClauseResult[];
}
```

### 7.4 API Endpoints Specification

| Method | Endpoint | Client Purpose | Expected Response |
| :---: | :--- | :--- | :--- |
| `GET` | `/health` | Verify server liveness & Tesseract readiness. | `200 { status: "ok", ml_mode: "real" }` |
| `POST` | `/v1/documents` | Upload contract file (multipart `file`). | `202 { document_id, status: "processing" }` |
| `GET` | `/v1/documents/{id}` | Poll analysis progress and fetch results. | `200 { status: "done", result: DocumentAnalysisResult }` |
| `POST` | `/v1/documents/{id}/chat` | Submit question regarding active document. | `200 { answer: string, source_clause_ids: number[] }` |
| `GET` | `/v1/notaries/nearby` | Fetch nearby verified notaries by lat/long. | `200 { notaries: NotaryItem[] }` |

---

<div style="page-break-after: always;"></div>

# 8. Testing

### 8.1 Component & UI Testing

UI components are verified using **Jest** and **React Native Testing Library**:
- **`RiskBadge` Test:** Confirms correct background color tokens and label rendering for `'safe'`, `'caution'`, and `'risky'` props.
- **`ComprehensionToggle` Test:** Verifies that pressing persona pills triggers the callback function with expected `'teen'`, `'adult'`, and `'senior'` values.
- **`ClauseCard` Test:** Confirms card expands to reveal risk rationale and legal consequence on user press.

### 8.2 Unit Testing

Unit tests cover client-side calculations and formatting utilities:
- **Stamp Duty Calculation:** Verifies mathematical accuracy against Gujarat Stamp Act Article 30/30A schedules (e.g., ₹15,000 rent + ₹30,000 deposit over 11 months correctly yields ₹700 stamp duty).
- **Network Client:** Verifies error interceptors correctly format network failure responses.

### 8.3 Integration Testing

End-to-end integration tests on Android emulators and physical devices validate:
1. **Full Scan-to-Result Flow:** Camera capture $\to$ Multipart Upload $\to$ Progress Polling $\to$ Results Dashboard display.
2. **Chat Q&A Flow:** Tapping suggested query chip $\to$ API roundtrip $\to$ Assistant message rendering with clickable citation chip navigating to Clause Detail.

### 8.4 Test Cases Matrix

| TC ID | Test Scenario | Input Data | Expected Output | Status |
| :---: | :--- | :--- | :--- | :---: |
| **TC-RN-01** | App Launch & Splash Screen | Tap app icon | Splash renders, transitions cleanly to Home dashboard | **Pass** |
| **TC-RN-02** | Camera Permission Granted | Tap "Scan Lease" button | Camera viewfinder opens with alignment guide overlay | **Pass** |
| **TC-RN-03** | Camera Permission Denied | Deny permission dialog | Displays permission fallback UI with button to open settings | **Pass** |
| **TC-RN-04** | Single-Page Document Capture | Tap shutter button | Capture reel displays 1 thumbnail with delete/retake icons | **Pass** |
| **TC-RN-05** | Multi-Page Capture Reel | Capture 3 successive pages | All 3 thumbnails displayed in horizontal scroll reel | **Pass** |
| **TC-RN-06** | PDF Document Import | Select valid `lease.pdf` (4MB) | Transitions to Processing screen with document name | **Pass** |
| **TC-RN-07** | Oversized File Upload | Select PDF $> 10\text{ MB}$ | Alert snackbar: "File exceeds 10MB limit" | **Pass** |
| **TC-RN-08** | Asynchronous Progress Polling | Active document processing | Polling updates stage text: Deskew $\to$ OCR $\to$ Risk | **Pass** |
| **TC-RN-09** | Results Dashboard Display | Analysis completes successfully | Safety Score gauge, risk pills, and clause cards render | **Pass** |
| **TC-RN-10** | Risk Category Filter Chip | Tap "Risky" filter chip | FlatList filters instantly, displaying only critical clauses | **Pass** |
| **TC-RN-11** | Demographic Persona Switch | Tap "Senior" toggle | Typography enlarges to 18pt; plain Senior text rendered | **Pass** |
| **TC-RN-12** | Grounded Chat Interaction | Type: "What is my deposit?" | Response renders citing [Clause 5]; chip navigates to detail | **Pass** |
| **TC-RN-13** | Stamp Duty Calculation | Rent: ₹20,000, Deposit: ₹40,000 | Displays statutory duty breakdown: Stamp Paper ₹800 | **Pass** |
| **TC-RN-14** | Dark Mode Toggle | Toggle switch in Settings | UI updates across all screens to dark background tokens | **Pass** |
| **TC-RN-15** | Offline History Access | Enable Airplane Mode $\to$ Open History | Cached contracts load from AsyncStorage with full details | **Pass** |

---

<div style="page-break-after: always;"></div>

# 9. Agile Documentation

### 9.1 Project Charter

| Field | Project Charter Specification |
| :--- | :--- |
| **Project Name** | NyayaSimplify — Rental Agreement Simplification & Risk Detection App |
| **Course & Code** | React Native Mobile Development (IMSC Sem 9), Capstone Project |
| **Academic Year** | 2025–2026 |
| **University** | Lok Jagruti Kendra University (LJU) — L.J. School of Computer Applications |
| **Faculty Guide** | Prof. Swati D. Londhe |
| **Head of Dept. & Director** | Dr. Alok Manke |
| **Team Members** | Kirtan Soni (22004500210259), Nikhil Chauhan (22004500210031), Aayush Shah (22004500210159) |
| **Primary Technology Stack** | React Native 0.86, React 19, Expo SDK 57, TypeScript, React Navigation, Axios |
| **Target Platform** | Android (min SDK 24, target SDK 34) & iOS |
| **Project Goal** | Build a high-performance cross-platform mobile application providing camera-based agreement scanning, interactive risk visualization, multi-persona plain text, and statutory tools. |

### 9.2 Sprint Planning

| Sprint | Duration | Primary Mobile Sprint Goal | Key Deliverables |
| :---: | :---: | :--- | :--- |
| **Sprint 0** | Weeks 1–2 | Project Setup, Architecture & Home Dashboard | Expo managed setup with TypeScript; React Navigation bottom tabs; design token system; Home dashboard skeleton. |
| **Sprint 1** | Weeks 3–4 | Document Scanner & Processing View | `expo-camera` capture screen with edge alignment; multi-page capture reel; animated asynchronous processing screen. |
| **Sprint 2** | Weeks 5–6 | Results Dashboard & Risk Card UI | Results dashboard with Safety Score gauge; risk count summary pills; collapsible `ClauseCard` with `RiskBadge`. |
| **Sprint 3** | Weeks 7–8 | Multi-Tier Simplification & Grounded Chat | `ComprehensionToggle` (Teen/Adult/Senior); dynamic typography scaling; interactive Chat screen with citation chips. |
| **Sprint 4** | Weeks 9–10 | Statutory Checklist, Duty Calc & Persistence | Gujarat Stamp Duty Calculator wizard; Notary Locator map view; `AsyncStorage` document history store. |
| **Sprint 5** | Weeks 11–12 | UI Hardening, Accessibility & APK Release | 60 FPS performance profiling; WCAG AA audit; settings screen; release APK generation using EAS Build. |

### 9.3 User Stories

- **US-RN-01:** As a tenant, I want to photograph my paper rental agreement using my phone camera with alignment guides so that I don't have to type out legal text manually.
- **US-RN-02:** As a tenant, I want to upload a PDF lease file so that I can analyze agreements received via email or WhatsApp.
- **US-RN-03:** As a user, I want an animated progress screen showing processing stages so that I know the app is actively working on my document.
- **US-RN-04:** As a tenant, I want an overall Safety Score (0–100) so that I can gauge immediately whether my agreement is safe or risky.
- **US-RN-05:** As a user, I want color-coded badges on every clause card so that I can identify critical concerns at a glance.
- **US-RN-06:** As a tenant, I want to toggle between Teen, Adult, and Senior modes so that I can read the clause in language suited to my reading comfort.
- **US-RN-07:** As a tenant, I want to ask questions in chat and tap citation chips to jump directly to the relevant clause in my agreement.
- **US-RN-08:** As a tenant in Gujarat, I want to calculate exact stamp duty fees so that I know what stamp paper value is legally required.
- **US-RN-09:** As a tenant, I want to locate nearby registered notary offices on a map so that I can execute my agreement without searching online.
- **US-RN-10:** As a user, I want previously analyzed agreements saved offline so that I can reference them during landlord disputes without internet.

### 9.4 Sprint Backlog

| Story ID | User Story Summary | Priority | Story Points | Status |
| :---: | :--- | :---: | :---: | :---: |
| **US-RN-01** | Camera document scanner with live alignment guide | High | 13 | **Done** |
| **US-RN-02** | Multi-page capture reel and PDF document picker | High | 8 | **Done** |
| **US-RN-03** | Asynchronous processing screen with polling status | High | 8 | **Done** |
| **US-RN-04** | Results dashboard with Safety Score & risk count pills | High | 13 | **Done** |
| **US-RN-05** | Collapsible `ClauseCard` with color-coded `RiskBadge` | High | 8 | **Done** |
| **US-RN-06** | 3-way `ComprehensionToggle` (Teen / Adult / Senior) | High | 8 | **Done** |
| **US-RN-07** | Interactive Grounded Chat with citation chips | High | 13 | **Done** |
| **US-RN-08** | Gujarat Stamp Duty calculator wizard UI | Medium | 8 | **Done** |
| **US-RN-09** | Nearby Notary Finder map & contact cards | Medium | 5 | **Done** |
| **US-RN-10** | Offline document history store using `AsyncStorage` | Medium | 5 | **Done** |
| **US-RN-11** | User settings, theme toggle, and disclaimer | Low | 4 | **Done** |
| **US-RN-12** | Production APK generation via EAS Build | Low | 3 | **Done** |

### 9.5 Test Plan

- **Testing Strategy:** Multi-level testing strategy combining component unit testing via Jest and React Native Testing Library with physical device verification on Android 12, 13, and 14 hardware.
- **Test Environment:** Android Studio Hedgehog Emulator (Pixel 7, API 34) and physical Samsung Galaxy S21 (Android 14).
- **Test Scope:** Camera capture fidelity, multipart upload handling, polling resilience, list virtualization framerates, state persistence, and responsive font scaling.
- **Acceptance Criteria:** Zero app crashes or memory leaks during navigation; steady 60 FPS list scrolling; all High-priority test cases passing.

### 9.6 Burn-down Chart

The following table summarizes story point velocity across the 6 sprints:

| Sprint | Planned Points | Completed Points | Cumulative Remaining |
| :---: | :---: | :---: | :---: |
| **Sprint 0** | 16 | 16 | 80 |
| **Sprint 1** | 21 | 21 | 59 |
| **Sprint 2** | 21 | 21 | 38 |
| **Sprint 3** | 21 | 21 | 17 |
| **Sprint 4** | 13 | 13 | 4 |
| **Sprint 5** | 4 | 4 | 0 |

**Total Mobile Story Points Completed:** 96 / 96 (100% on schedule).

```
Story Points Remaining
100 ──● (Start: 96)
 80 ────● (Sprint 0: 80)
 60 ──────● (Sprint 1: 59)
 40 ────────● (Sprint 2: 38)
 20 ──────────● (Sprint 3: 17)
  5 ────────────● (Sprint 4: 4)
  0 ──────────────● (Sprint 5: 0)
    S0   S1   S2   S3   S4   S5
```

---

<div style="page-break-after: always;"></div>

# 10. Application Output

### 10.1 Application Screenshots

---

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 1: Splash Screen]                                                          |
| Description: Application launch screen featuring NyayaSimplify balance-scale logo, brand typography,|
| and animated loading indicator.                                                                    |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 2: Home Screen Dashboard]                                                  |
| Description: Home tab displaying quick-action cards ("Scan Lease", "Upload PDF", "Duty Calculator",|
| "Notary Finder"), statutory rights tip banner, and recent agreement list.                          |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 3: Document Camera Scanner Screen]                                         |
| Description: Active camera capture interface showing live document edge framing guide overlay,    |
| flash toggle, shutter button, and multi-page capture thumbnail reel.                               |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 4: PDF Document Picker Interface]                                          |
| Description: Native system file picker allowing users to select PDF agreement files from device    |
| storage or cloud drive folders.                                                                    |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 5: Asynchronous Processing & Polling Screen]                               |
| Description: Engaging multi-stage status screen displaying animated radar spinner, progress        |
| percentage, and step indicator (Deskewing -> OCR -> Segmenting -> Risk Auditing).                  |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 6: Results Dashboard Overview]                                             |
| Description: Results screen displaying overall Safety Score (e.g., 82/100), risk breakdown pills   |
| (12 Safe, 4 Caution, 2 Risky), category filter chips, and top clause cards.                       |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 7: Category & Risk Filtered View]                                          |
| Description: Results dashboard filtered by 'Risky' tab, highlighting critical covenants in red.   |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 8: Clause Detail Screen — Adult Reading Level]                             |
| Description: Clause detail view displaying verbatim legal text, risk severity badge, risk reason,  |
| legal consequence, and 3-way toggle set to Adult mode.                                             |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 9: Clause Detail Screen — Teen Reading Level]                              |
| Description: Clause detail view with ComprehensionToggle set to Teen mode, displaying simplified   |
| language free of legal jargon.                                                                     |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 10: Clause Detail Screen — Senior Citizen Reading Level]                   |
| Description: Clause detail view with ComprehensionToggle set to Senior mode, displaying enlarged  |
| 18pt high-contrast text and descriptive explanation.                                               |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 11: Conversational Chat Screen with Suggested Chips]                        |
| Description: In-doc Q&A chat interface displaying suggested question chips ("What is my notice?", |
| "Deposit refund policy?") and message bubbles.                                                     |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 12: Grounded Chat Response with Clickable Citation Chip]                   |
| Description: Assistant chat bubble answering a tenant query and rendering a clickable [Clause 7]   |
| citation pill that navigates directly to the source clause.                                        |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 13: Gujarat Stamp Duty Calculator Screen]                                  |
| Description: Interactive calculator screen with input fields for rent, deposit, and term, showing  |
| statutory calculation breakdown under Gujarat Stamp Act Article 30/30A.                            |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 14: Nearby Notary & Stamp Vendor Locator Screen]                           |
| Description: Map view displaying device location and pins for registered notary offices, with a     |
| bottom card showing office contact details and directions.                                         |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 15: Document History Screen]                                               |
| Description: History tab listing previously scanned agreements cached locally with date, safety    |
| score badge, and quick-open actions.                                                               |
+----------------------------------------------------------------------------------------------------+
```

<br>

```
+----------------------------------------------------------------------------------------------------+
| [SCREENSHOT PLACEHOLDER 16: User Settings Screen & Theme Toggle]                                   |
| Description: Settings screen showing Dark Mode switch toggle, default comprehension persona         |
| selector, legal disclaimer, and app build version.                                                 |
+----------------------------------------------------------------------------------------------------+
```

---

### 10.2 Application Navigation & User Flow

| User Workflow | Step-by-Step Navigation Path | Screen Output / Feedback |
| :--- | :--- | :--- |
| **New Document Capture** | Home $\to$ Tap "Scan Document" $\to$ Align camera with contract $\to$ Tap Shutter $\to$ Review Reel $\to$ Tap "Analyze" | Transitions to Processing Screen; displays animated stage progress. |
| **PDF Document Upload** | Home $\to$ Tap "Upload PDF" $\to$ File picker opens $\to$ Select PDF agreement file $\to$ Confirm | File validates ($\le 10\text{ MB}$); transitions to Processing Screen. |
| **Review Agreement Risks** | Processing ends $\to$ Auto-navigates to Results Screen $\to$ Review Safety Score $\to$ Tap "Critical Risks" pill | List filters to display only red-flagged covenants. |
| **Examine Clause & Toggle Mode** | Results $\to$ Tap specific Clause Card $\to$ Clause Detail screen opens $\to$ Tap "Teen" or "Senior" pill | Content transitions smoothly to simplified plain-text wording. |
| **Interrogate Contract (Chat)** | Clause Detail / Results $\to$ Tap Chat Icon $\to$ Select question chip $\to$ Submit | Response generated citing source clause; tap citation to view clause. |
| **Calculate Gujarat Stamp Duty** | Home $\to$ Tap "Duty Calculator" $\to$ Enter Rent (₹15k) & Deposit (₹30k) $\to$ Tap Calculate | Real-time statutory breakdown: Stamp Paper ₹700, Registration ₹1,000. |
| **Find Nearby Notary** | Home $\to$ Tap "Find Notary" $\to$ Location permission granted $\to$ View map pins | Displays nearest 5 notary offices within 5km radius with phone numbers. |
| **Offline History Review** | Bottom Tab $\to$ Tap "History" $\to$ Tap previously analyzed agreement | Loads complete cached contract and clause cards instantly from storage. |

---

<div style="page-break-after: always;"></div>

# 11. Deployment

### 11.1 APK Generation & EAS Build Pipeline

NyayaSimplify utilizes **Expo Application Services (EAS Build)** and local Gradle toolchains to compile optimized Android release binaries:

```bash
# 1. Install EAS CLI globally
npm install -g eas-cli

# 2. Log in to Expo account
eas login

# 3. Configure build profile in eas.json
eas build:configure

# 4. Trigger cloud release build for Android APK
eas build --platform android --profile preview

# 5. Local standalone APK build (Alternative via React Native CLI / Gradle)
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
# Output APK: android/app/build/outputs/apk/release/app-release.apk
```

### 11.2 Key Dependencies & Libraries

| Dependency Package | Installed Version | Technical Purpose |
| :--- | :--- | :--- |
| `react` | `19.2.3` | Core React framework. |
| `react-native` | `0.86.3` | Cross-platform native mobile runtime. |
| `expo` | `~57.0.22` | Managed mobile workflow and native runtime APIs. |
| `expo-router` | `~57.0.21` | File-based routing and deep linking engine. |
| `@react-navigation/native` | `^7.1.8` | Core navigation primitives and containers. |
| `@react-navigation/bottom-tabs`| `^7.4.0` | Material bottom tab bar implementation. |
| `expo-camera` | `~57.0.5` | Native camera module for physical document scanning. |
| `expo-document-picker` | `~57.0.2` | Native file picker for PDF contract ingestion. |
| `expo-image-picker` | `~57.0.17` | Access to device photo gallery. |
| `react-native-reanimated` | `4.5.1` | Hardware-accelerated UI animations and gestures. |
| `axios` | `^1.19.0` | Promise-based HTTP client for FastAPI backend calls. |
| `@react-native-async-storage/async-storage` | `~2.1.0` | Unencrypted, persistent, key-value offline storage. |
| `expo-location` | `~57.0.4` | GPS sensor access for Notary Finder module. |

### 11.3 Minimum System Requirements

- **Android Target:** Android 7.0 (Nougat, API 24) or higher; Android 14 (API 34) recommended.
- **iOS Target:** iOS 15.0 or higher.
- **Development Environment:** Node.js v18.18+ or v20.x, npm v9+, Android Studio Hedgehog with Android SDK Platform 34 and Build-Tools 34.0.0.

---

<div style="page-break-after: always;"></div>

# 12. Proposed Enhancements

| # | Enhancement Title | Technical Scope | Priority |
| :---: | :--- | :--- | :---: |
| 1 | **Multi-Language Voice Dictation (Speech-to-Text)** | Allow tenants to speak questions aloud in Hindi, Gujarati, or English using `expo-speech` and Whisper API. | **High** |
| 2 | **Automated Landlord Negotiation Emailer** | One-tap generator drafting formal, polite emails to landlords requesting revision of risky clauses (e.g., expanding 7-day notice to 30 days). | **High** |
| 3 | **Biometric Document Vault** | Secure cached agreements behind device fingerprint / Face ID authentication using `expo-local-authentication`. | **Medium** |
| 4 | **Pan-India Stamp Duty Multi-State Rules** | Expand stamp duty engine beyond Gujarat to support Maharashtra, Karnataka, Delhi, and Telangana tenancy schedules. | **Medium** |
| 5 | **Direct Notary Appointment Booking** | Partner with local legal centers to enable in-app appointment scheduling for lease notarization. | **Low** |

---

<div style="page-break-after: always;"></div>

# 13. Conclusion

The **NyayaSimplify** mobile application successfully demonstrates the power of modern cross-platform development using **React Native** and **Expo** to solve a pressing, real-world civic problem. By translating complex, archaic residential lease contracts into an interactive, accessible mobile experience, NyayaSimplify restores parity between landlords and tenants.

The application incorporates a robust technical architecture: a resilient asynchronous communication layer with live status polling, atomic UI component hierarchies, dynamic typography adapting to Senior Citizens, and an offline-first storage engine ensuring contracts remain accessible without network dependency. Coupled with practical statutory utilities such as the Gujarat Stamp Duty Calculator and GPS-driven Notary Finder, NyayaSimplify evolves beyond a passive text reader into a comprehensive tenant onboarding companion.

Through five Agile sprints delivering 96 planned story points on schedule, the application proves that modern mobile design, paired with ethical AI, can demystify the law and make legal literacy an everyday reality for every Indian citizen.

---

<div style="page-break-after: always;"></div>

# 14. Bibliography / References

1. **React Native Documentation:** Meta Open Source. "React Native: Learn once, write anywhere." *https://reactnative.dev/docs/getting-started*, 2024.
2. **Expo Framework:** Expo Documentation. "Develop, build, and deploy apps for any platform." *https://docs.expo.dev/*, 2024.
3. **Expo Router:** Expo Documentation. "File-based routing for React Native apps." *https://docs.expo.dev/router/introduction/*, 2024.
4. **React Navigation:** Witalewski, P., et al. "Routing and navigation for React Native applications." *https://reactnavigation.org/*, 2024.
5. **React Native Reanimated:** Software Mansion. "Next-generation animations engine for React Native." *https://docs.swmansion.com/react-native-reanimated/*, 2024.
6. **Axios HTTP Client:** Axios Project. "Promise based HTTP client for the browser and node.js." *https://axios-http.com/*, 2024.
7. **Google Places API:** Google Maps Platform. "Places API for location search and details." *https://developers.google.com/maps/documentation/places/web-service/overview*, 2024.
8. **Gujarat Stamp Act, 1958:** Government of Gujarat Legal Department. *Schedule I, Article 30/30A: Leases and Leave & License*, 1958.
9. **Model Tenancy Act, 2021:** Ministry of Housing and Urban Affairs, Government of India. *Official Gazette of India*, 2021.
10. **Material Design 3:** Google Material Design Team. "Material 3 design guidelines and color systems." *https://m3.material.io/*, 2024.

