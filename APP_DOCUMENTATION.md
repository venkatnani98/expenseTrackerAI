# Expense Tracker AI - Complete App Documentation

## 📱 Project Overview

**Expense Tracker AI** is a React Native + Expo application designed for travelers to manage their travel budget and expenses in real-time. It features:
- Budget tracking with real-time spending insights
- Multi-currency support with country-based auto-configuration
- AI-powered money-saving suggestions using OpenAI
- Expense categorization and history management
- Location-based expense tracking
- Persistent data storage using AsyncStorage

---

## 🗂️ Project Structure

```
expenseTrackerAI/
├── app/                          # Main app screens (Expo Router)
│   ├── _layout.tsx              # Root layout with providers
│   ├── modal.tsx                # Modal screens
│   ├── +not-found.tsx           # 404 page
│   ├── +native-intent.tsx       # Native intent handler
│   └── (tabs)/                  # Tabbed navigation screens
│       ├── _layout.tsx          # Tab navigator configuration
│       ├── index.tsx            # Dashboard/Home screen
│       ├── add.tsx              # Add new expense screen
│       ├── history.tsx          # Expense history & editing
│       ├── insights.tsx         # Analytics & AI suggestions
│       └── settings.tsx         # App settings
├── providers/                    # React Context & State Management
│   └── expense-provider.tsx     # Global expense store with React Query
├── constants/                    # App constants and configuration
│   ├── expense.ts               # Expense types, categories, currencies, theme
│   └── colours.ts               # Color definitions
├── types/                        # TypeScript type definitions
│   └── expense.ts               # Core data types
├── utils/                        # Utility functions
│   ├── ai.ts                    # AI suggestion generation
│   └── location.ts              # Geolocation utilities
├── components/                   # Reusable React components
│   └── app-error-boundary.tsx   # Error boundary wrapper
├── assets/                       # Images and static files
│   └── images/
├── .env                         # Environment variables (local)
├── .env.example                 # Environment template
├── app.json                     # Expo configuration
├── package.json                 # Dependencies
├── tsconfig.json                # TypeScript configuration
└── eas.json                     # EAS Build configuration

```

---

## 📄 File-by-File Documentation

### **Root Configuration Files**

#### `app.json`
**Purpose**: Expo application manifest and build configuration
- App name, slug, and version
- Platform-specific settings (iOS, Android, Web)
- Plugin configuration (router, splash screen)
- Experimental features (Typed Routes, React Compiler)

#### `package.json`
**Purpose**: Project dependencies and npm scripts
- **Scripts**:
  - `npm start` - Start Expo dev server
  - `npm run android` - Launch on Android emulator
  - `npm run ios` - Launch on iOS simulator
  - `npm run web` - Launch web version
  - `npm run lint` - Run ESLint
- **Key Dependencies**:
  - `expo-router` - Navigation framework
  - `@tanstack/react-query` - Server state management
  - `@react-native-async-storage/async-storage` - Persistent storage
  - `@react-native-picker/picker` - Native picker component
  - `@rork-ai/toolkit-sdk` - AI integration
  - `expo-location` - Geolocation API

#### `.env` & `.env.example`
**Purpose**: Environment variables for sensitive configuration
- `EXPO_PUBLIC_OPENAI_API_KEY` - OpenAI API key for AI features
- Prefix `EXPO_PUBLIC_` makes variables accessible in app
- `.env.example` serves as a template for new developers

---

### **Core Types** (`types/expense.ts`)

```typescript
// Expense category type (extensible string)
type ExpenseCategory = string;

// Application settings
interface ExpenseSettings {
  travelLocation: string;        // Current travel destination
  country: string;               // Selected country code (e.g., "US", "IN")
  currency: string;              // Currency code (e.g., "USD", "INR")
  aiSuggestionsEnabled: boolean;  // Toggle AI features
  categories: ExpenseCategory[];  // User-defined categories
}

// Single expense transaction
interface ExpenseItem {
  id: string;                    // Unique identifier
  amount: number;                // Expense amount
  category: ExpenseCategory;     // Category (food, transport, etc.)
  note: string;                  // User notes
  locationLabel: string;         // Geographic location
  createdAt: string;             // ISO timestamp
}

// AI suggestion object
interface AiSuggestion {
  id: string;
  title: string;                 // Suggestion title
  description: string;           // Detailed advice
  priority: "save_now" | "good_option" | "watch";
}
```

---

### **Constants** (`constants/expense.ts`)

**Expense Categories**
```typescript
DEFAULT_CATEGORIES = ["food", "transport", "stay", "activity", "shopping", "other"]
```

**Country-Currency Mapping**
```typescript
COUNTRY_CURRENCY_OPTIONS = [
  { country: "United Arab Emirates", code: "AE", currency: "AED", symbol: "د.إ" },
  { country: "India", code: "IN", currency: "INR", symbol: "₹" },
  { country: "United States", code: "US", currency: "USD", symbol: "$" },
  // ... 7 more countries
]
```

**Helper Functions**
- `getCurrencyByCountry(code)` - Returns currency for a country code
- `getCountryLabel(code)` - Returns full country name
- `formatCategoryLabel(category)` - Formats category name for display
- `formatCurrency(amount, code)` - Formats amount with currency using Intl API

**Theme Configuration**
```typescript
THEME = {
  bg: "#07111F",           // Dark blue background
  card: "#0D1A2A",         // Card background
  text: "#EAF2FF",         // Light text
  accent: "#18D4A7",       // Teal accent
  danger: "#FF6B6B",       // Red danger color
  warning: "#F7B955",      // Orange warning
}
```

---

### **State Management** (`providers/expense-provider.tsx`)

**Purpose**: Global state management using React Context + React Query

**Features**:
- ✅ Centralized expense store
- ✅ Automatic AsyncStorage persistence
- ✅ TypeScript-safe context hook
- ✅ Legacy data migration from v1

**Context Value Interface**
```typescript
interface ExpenseContextValue {
  // Data
  budget: number;
  expenses: ExpenseItem[];
  totalSpent: number;
  remaining: number;
  isLoading: boolean;
  settings: ExpenseSettings;
  
  // Setters
  setBudget: (amount: number) => void;
  setTravelLocation: (location: string) => void;
  setCountry: (country: string) => void;
  setCurrency: (currency: string) => void;
  setAiSuggestionsEnabled: (enabled: boolean) => void;
  addCategory: (category: string) => void;
  updateCategory: (index: number, category: string) => void;
  removeCategory: (category: string) => void;
  
  // Expense operations
  addExpense: (input: AddExpenseInput) => void;
  updateExpense: (input: UpdateExpenseInput) => void;
  removeExpense: (id: string) => void;
}
```

**Data Persistence**:
- Stores to AsyncStorage with key: `"travel-expense-store-v2"`
- Sanitizes all data on load to prevent corruption
- Automatically migrates from v1 schema

**Usage in Components**:
```typescript
const { budget, setBudget, expenses, addExpense } = useExpenseStore();
```

---

### **Screens (App Routes)**

#### `app/_layout.tsx` (Root Layout)
**Purpose**: App initialization and provider setup
- Sets up React Query client
- Wraps app with Expense Provider
- Adds Error Boundary
- Initializes Gesture Handler
- Hides splash screen after load

#### `app/(tabs)/_layout.tsx` (Tab Navigation)
**Purpose**: Bottom tab navigation configuration
- 5 tabs: Home (Dashboard), Add, History, Insights, Settings
- Tab icons and labels configuration
- Header styling

---

### **Screen: Dashboard** (`app/(tabs)/index.tsx`)

**Purpose**: Main dashboard showing budget status and AI suggestions

**Key Features**:
1. **Budget Display**
   - Shows remaining budget with animated progress bar
   - Displays total spent and budget amount
   - Spending pace indicator: "On track" / "Moderate pace" / "High pace" / "Over budget"

2. **Recent Expenses List**
   - Shows latest 5 transactions
   - Amount, category, note, and location

3. **AI Suggestions**
   - Fetches real-time suggestions based on spending pattern
   - Uses React Query for caching
   - Shows 3 priority-ranked tips

**State Management**:
```typescript
- animatedProgress: Animated.Value (smooth progress animation)
- progress: percentage of budget spent
- aiQuery: React Query for AI suggestions
```

**User Interactions**:
- Edit budget amount with TextInput
- Tap expense to navigate to history
- Swipe to see all suggestions

---

### **Screen: Add Expense** (`app/(tabs)/add.tsx`)

**Purpose**: Create new expense transactions

**Form Fields**:
1. Amount (decimal input)
2. Category (chip selection from user's categories)
3. Note (optional text)
4. Location (text or auto-detect via "Use Current Location")

**Features**:
- Real-time currency display
- Current location auto-detection
- Category validation (fallback to first category if invalid)
- Keyboard avoidance on iOS

**Validation**:
```typescript
- Amount must be positive and finite
- Category must be in user's category list
- Location defaults to travel location if empty
```

**After Save**:
- Clears form fields
- Shows success alert
- Persists to AsyncStorage

---

### **Screen: History** (`app/(tabs)/history.tsx`)

**Purpose**: View, edit, and delete expense transactions

**Features**:
1. **List View**
   - Displays all expenses in chronological order
   - Shows amount, category badge, note, location, and date
   - Empty state message when no expenses

2. **Inline Editing**
   - Click "Edit" to enter edit mode
   - Modify amount, note, location, category
   - Confirm or cancel changes
   - "Delete" button for removal

3. **Category Display**
   - Category icons with color coding
   - Category label formatting

**State Tracking**:
```typescript
- editingId: Tracks which expense is being edited
- Form fields: amount, note, locationLabel, category
```

**Validation**:
- Amount must be positive
- Category must exist in settings
- Location defaults to travel location if empty

---

### **Screen: Insights** (`app/(tabs)/insights.tsx`)

**Purpose**: Analytics and money-saving recommendations

**Components**:

1. **Overspending Alert**
   - Identifies category with highest spending
   - Shows formatted category total

2. **Category Breakdown**
   - Table of all categories with totals
   - Formatted currency display

3. **AI Local Savings Ideas**
   - Displays 3 AI-generated suggestions
   - Priority-colored badges (save_now, good_option, watch)
   - Shows "disabled" message if AI is turned off
   - Loading state during AI fetch

**Data Computation**:
```typescript
categoryTotals = aggregate expenses by category
topCategory = category with max spending
```

**AI Integration**:
- Uses React Query with caching
- Disabled if `settings.aiSuggestionsEnabled === false`
- Falls back to default suggestions if API fails

---

### **Screen: Settings** (`app/(tabs)/settings.tsx`)

**Purpose**: App configuration and preferences

**Settings Sections**:

1. **Travel Location**
   - Text input for current destination
   - Save button to persist

2. **Country Selection**
   - Chip selector showing all 10 countries
   - Auto-updates currency when country changes
   - Currently selected country shows checkmark

3. **Currency (Manual Override)**
   - Chip selector with all supported currencies
   - Allows manual currency override if needed

4. **AI Suggestions Toggle**
   - Switch to enable/disable AI features
   - Affects home screen and insights page

5. **Categories Management**
   - Add new category via text input + button
   - Edit existing categories (inline)
   - Delete categories (disabled if only 1 left)

**Country-Currency Coupling**:
```typescript
onCountryChange = (code) => {
  setCountry(code);
  const currency = getCurrencyByCountry(code);
  if (currency) setCurrency(currency);
}
```

**Category Validation**:
- Minimum 1 category required
- Duplicate check on add/edit
- Normalized to lowercase
- Displayed with proper capitalization

---

### **Utilities**

#### `utils/ai.ts`
**Purpose**: AI suggestion generation using OpenAI API

**Function**: `generateSavingsSuggestions(params)`
```typescript
Input: {
  budget: number,
  totalSpent: number,
  locationLabel: string,
  expenses: ExpenseItem[]
}

Output: AiSuggestion[] (3 items with title, description, priority)
```

**Process**:
1. Validates OpenAI API key from `.env`
2. Formats top 15 expenses for context
3. Sends to OpenAI via `@rork-ai/toolkit-sdk`
4. Parses response with Zod schema validation
5. Falls back to hardcoded suggestions on error

**Fallback Suggestions**:
- "Watch food spending" (save_now)
- "Use public transport pass" (good_option)
- "Bundle activities" (watch)

**Error Handling**:
- Logs errors to console
- Returns fallback suggestions
- Never breaks UI flow

#### `utils/location.ts`
**Purpose**: Geolocation services for expense tracking

**Function**: `getCurrentLocationLabel()`
```typescript
Output: string (city name or "Unknown location")
```

**Implementation**:
- **Web**: Uses Geolocation API via browser
- **Native**: Uses `expo-location` with reverse geocoding
- Requests foreground location permission
- Returns city name (or region/coordinates if unavailable)
- 8-second timeout to prevent hanging

---

### **Components**

#### `components/app-error-boundary.tsx`
**Purpose**: Error boundary for React error handling

**Features**:
- Catches render errors in child components
- Shows user-friendly error message
- "Retry" button to recover
- Prevents white screen of death

**Error Message**:
```
"Something went wrong"
"Please retry. Your saved expenses are still safe."
```

---

## 🔄 Data Flow Architecture

```
User Interaction
        ↓
Screen Component (e.g., add.tsx)
        ↓
useExpenseStore() → reads/calls context
        ↓
ExpenseProvider (expense-provider.tsx)
        ↓
React Query + AsyncStorage
        ↓
Persist to Device Storage
```

### Example: Adding an Expense
```
1. User enters amount, category, note in add.tsx
2. Clicks "Save"
3. Calls addExpense() from useExpenseStore
4. Provider validates and creates ExpenseItem with ID
5. Updates local state + persistent storage
6. AsyncStorage writes to device
7. Component shows success alert
8. Form clears
9. Data available to other screens (history, insights)
```

---

## 🚀 Getting Started

### Installation
```bash
cd expenseTrackerAI
npm install --legacy-peer-deps
```

### Environment Setup
```bash
# Create .env file
echo "EXPO_PUBLIC_OPENAI_API_KEY=your_api_key_here" > .env
```

### Running the App
```bash
# Expo dev server
npm start

# Launch on specific platform
npm run android    # Android emulator
npm run ios        # iOS simulator
npm run web        # Web browser
```

---

## 🔧 Common Modification Points

### Add New Expense Category
1. Update `DEFAULT_CATEGORIES` in `constants/expense.ts`
2. Add category icon in `CATEGORY_ICONS`
3. Add label in `CATEGORY_LABELS`
4. Category selection in UI automatically updates

### Add New Country/Currency
1. Update `COUNTRY_CURRENCY_OPTIONS` in `constants/expense.ts`
2. Auto-populated in country picker
3. Currency automatically set on selection

### Customize Theme Colors
1. Edit `THEME` object in `constants/expense.ts`
2. Applied globally via `useExpenseStore()` and `THEME` import
3. Colors: background, cards, text, accent, danger, warning

### Modify AI Suggestions
1. Update prompt in `utils/ai.ts` - `generateSavingsSuggestions()`
2. Change fallback suggestions in `getFallbackSuggestions()`
3. Adjust Zod schema if response format changes

### Change Budget Calculation
1. Modify `totalSpent` calculation in provider
2. Update `remaining` computed value
3. Progress percentage logic in dashboard screen

---

## 📊 Key Technologies

| Library | Purpose | Version |
|---------|---------|---------|
| Expo Router | File-based navigation | ~6.0.17 |
| React Query | Server state management | ^5.83.0 |
| AsyncStorage | Local persistence | 2.2.0 |
| Zod | Schema validation | ^4.3.6 |
| Lucide Icons | UI icons | ^0.542.0 |
| @rork-ai/toolkit | AI integration | ^0.2.51 |
| expo-location | Geolocation | ~19.0.8 |

---

## 🐛 Debugging

### Enable Logging
Most modules log with prefixes:
- `[ExpenseStore]` - Provider logs
- `[AddExpense]` - Add screen logs
- `[AI]` - AI utility logs
- `[Location]` - Location utility logs
- `[Currency]` - Formatting logs
- `[ErrorBoundary]` - Error logs

### Check Storage
```typescript
// In console:
import AsyncStorage from '@react-native-async-storage/async-storage';
const data = await AsyncStorage.getItem('travel-expense-store-v2');
console.log(JSON.parse(data));
```

### Reset All Data
```typescript
await AsyncStorage.removeItem('travel-expense-store-v2');
// App will reinitialize with defaults
```

---

## 📝 Notes for Future Development

- The app uses React Context + React Query (not Redux)
- All data is client-side only (no backend)
- Expenses are stored as JSON in AsyncStorage
- AI features require valid OpenAI API key
- Currency formatting uses native Intl API
- Location permission required for auto-detection
- Error boundary prevents crashes, shows recovery UI

---

**Last Updated**: March 4, 2026  
**App Version**: 1.0.0
