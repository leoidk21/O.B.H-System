import React, { createContext, useContext, useState, ReactNode, useEffect} from "react";
import * as SecureStore from "expo-secure-store";
const API_BASE = "https://ela-untraceable-foresakenly.ngrok-free.dev/api";

const eventKeyFor = (userId: string) => `eventData_${userId}`;
const flagKeyFor = (userId: string) => `hasSubmittedEvent_${userId}`;

// ... interfaces for Part 2 data
interface EventSegment {
     name: string;
     notes: string;
     startTime: string;
     endTime: string;
}

interface Guest {
     id: string;
     name: string;
     status: string;
     inviteLink: string;
}

interface Expense {
     id: string;
     category: string;
     amount: number;
     status: string;
     proofUri?: string | null;
}

// ... CONTEXT TYPE DEFINITION
interface EventContextType {
     eventData: Record<string, any>;
     updateEvent: (key: string, value: any) => void;
     saveEventToBackend: () => Promise<void>;
     calculateCountdown: (eventDate: string) => {
          days: number,
          hours: number,
          minutes: number,
     };

     // ... METHODS FOR PART 2
     submitEventToDesktop: () => Promise<void>;
     getEventSummary: () => Record<string, any>;
     addGuest: (guest: Omit<Guest, "id">) => void;
     updateGuest: (id: string, updates: Partial<Guest>) => void;
     removeGuest: (id: string) => void;
     getGuests: () => Guest[];
     getGuestStats: () => {
          total: number,
          accepted: number,
          declined: number,
          pending: number,
     };

     markEventAsSubmitted: () => void;
     resetEventSubmission?: () => void;
     loadEventForCurrentUser: (userIdParam?: string) => Promise<void>;
     loadEventData: () => Promise<void>;
     debugStorageKeys: () => Promise<void>;
}

// ... CREATE CONTEXT
const EventContext = createContext<EventContextType | undefined>(undefined);
interface EventProviderProps {
     children: ReactNode;
}

// ... Main EventProvider component
export const EventProvider: React.FC<EventProviderProps> = ({ children }) => {
  const [eventData, setEventData] = useState<Record<string, any>>({});

    const loadEventData = async () => {
      try {
        const userId = await SecureStore.getItemAsync("userId");
        console.log('👤 Loading event data for userId:', userId);
        
        if (!userId) {
          console.log('❌ No userId found, setting empty data');
          setEventData({});
          return;
        }

        const eventDataString = await SecureStore.getItemAsync(`eventData_${userId}`);
        console.log('📦 Retrieved event data string:', eventDataString ? `Length: ${eventDataString.length}` : 'NULL');
        
        if (eventDataString) {
          const parsedData = JSON.parse(eventDataString);
          console.log('✅ Parsed event data keys:', Object.keys(parsedData));
          setEventData(parsedData);
        } else {
          console.log('📭 No event data found for user, setting empty object');
          setEventData({});
        }
      } catch (error) {
        console.error('❌ Error loading event data:', error);
        setEventData({});
      }
    };

    const updateEvent = async (key: string, value: any) => {
      const userId = await SecureStore.getItemAsync("userId");
      if (!userId) return;
      console.log("🧩 updateEvent called with:", key, "=", value);
      console.log("👤 Current userId:", userId);

      // Build the updated data object
      const newData = { ...eventData, [key]: value };

      // Update state immediately
      setEventData(newData);

      try {
        // Wait until it's fully written to storage
        await SecureStore.setItemAsync(`eventData_${userId}`, JSON.stringify(newData));
        console.log(`💾 Event data for user ${userId} saved successfully.`);
      } catch (error) {
        console.error("❌ Failed to save event data:", error);
      }
    };

    const markEventAsSubmitted = async () => {
      const userId = await SecureStore.getItemAsync("userId");
      if (!userId) return;
      await SecureStore.setItemAsync(flagKeyFor(userId), "true");
    };

    const resetEventSubmission = async () => {
      const userId = await SecureStore.getItemAsync("userId");
      if (!userId) return;
      setEventData({});
      await Promise.all([
        SecureStore.deleteItemAsync(flagKeyFor(userId)),
        SecureStore.deleteItemAsync(eventKeyFor(userId)),
      ]);
    };

    // ... GUEST MANAGEMENT METHODS
    const addGuest = (guest: Omit<Guest, "id">) => {
        const newGuest: Guest = {
              ...guest,
              id: Date.now().toString(),
        };

        // ... Update guest list
        const currentGuests = eventData.guests || [];
        const updatedGuests = [...currentGuests, newGuest];

        // ... Update guest count
        updateEvent("guests", updatedGuests);
        updateEvent("guestCount", updatedGuests.length);
    };

    // ... Update guest
    const updateGuest = (id: string, updates: Partial<Guest>) => {
        const currentGuests = eventData.guests || [];
        const updatedGuests = currentGuests.map((guest: Guest) =>
              guest.id === id ? { ...guest, ...updates } : guest,
        );
        updateEvent("guests", updatedGuests);
    };

    // ... Remove guest
    const removeGuest = (id: string) => {
        const currentGuests = eventData.guests || [];
        const updatedGuests = currentGuests.filter(
              (guest: Guest) => guest.id !== id,
        );
        updateEvent("guests", updatedGuests);
        updateEvent("guestCount", updatedGuests.length);
    };

    // ... Get guest list
    const getGuests = (): Guest[] => {
        return eventData.guests || [];
    };

    // ... Get guest stats
    const getGuestStats = () => {
        const guests = getGuests();
        return {
              total: guests.length,
              accepted: guests.filter((g) => g.status === "Accepted").length,
              declined: guests.filter((g) => g.status === "Declined").length,
              pending: guests.filter((g) => g.status === "Pending").length,
        };
    };

    // ... Calculate countdown
    const calculateCountdown = (eventDate: string) => {
        const now = new Date().getTime();
        const eventTime = new Date(eventDate).getTime();
        const difference = eventTime - now;

        // ... Prevent negative countdown
        if (difference <= 0) {
              return { days: 0, hours: 0, minutes: 0 };
        }

        // ... Calculate days, hours, and minutes
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
              (difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
        );
        const minutes = Math.floor(
              (difference % (1000 * 60 * 60)) / (1000 * 60),
        );

        // ... Return days, hours, and minutes
        return { days, hours, minutes };
    };

    // ... Save event to backend
    const saveEventToBackend = async () => {
        try {
              console.log("Saving event data to backend:", eventData);
        } catch (error) {
              console.error("Error saving event to backend:", error);
              throw error;
        }
    };

    // ... Get complete event summary for submission modal
    const getEventSummary = () => {
        const guests = eventData.guests || [];
        const guestStats = getGuestStats();
        const budgetArray = eventData.budget || [];

        const totalBudget = budgetArray.reduce(
              (sum: number, expense: Expense) => {
                  return sum + (expense.amount || 0);
              },
              0,
        );

        return {
              // ... Part 1 Data - SETTING UP
              event_type: eventData.event_type || "Wedding",
              event_date: eventData.event_date,
              guest_range: eventData.guest_range,
              client_name: eventData.client_name,
              client_email: eventData.client_email,
              client_phone: eventData.client_phone,
              package_price: eventData.package_price,
              partner_name: eventData.partner_name,
              full_client_name: eventData.full_client_name,
              formatted_event_date: eventData.formatted_event_date,

              // Part 2 Data - HOMEPAGE
              schedule: eventData.schedule || [],
              guests: guests,
              budget: eventData.budget || [],
              venue: eventData.venue || { name: "", address: "" },
              eSignature: eventData.eSignature || null,

              // Calculated fields
              totalGuests: guestStats.total,
              totalBudget: totalBudget,
              submissionDate: new Date().toISOString(),
              mobile_app_id: generateMobileAppId(),
              submitted_from: "OBH-APP",
        };
    };

    const generateMobileAppId = () => {
        return (
              "mobile-" +
              Date.now() +
              "-" +
              Math.random().toString(36).substring(2, 9)
        );
    };

    // ... Get stored token
    const getToken = async () => {
        try {
              const token = await SecureStore.getItemAsync("userToken");
              return token;
        } catch (error) {
              console.error("Error getting token:", error);
              return null;
        }
    };

    const loadEventForCurrentUser = async () => {
        return;
    };

    const submitEventToDesktop = async () => {
      try {
        console.log('🚀 Starting event submission...');
        console.log('📋 Current eventData:', eventData);
        
        const eventSummary = getEventSummary();
        const token = await SecureStore.getItemAsync("userToken");
        const userId = await SecureStore.getItemAsync("userId");

        console.log('🔑 Token exists:', !!token);
        console.log('👤 UserId for submission:', userId);

        if (!token) throw { error: "Not authenticated" };
        if (!eventSummary.eSignature) throw new Error("E-Signature is required");

        console.log('🌐 Sending to backend...');
        const response = await fetch(`${API_BASE}/event-plans/submit`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "ngrok-skip-browser-warning": "true",
          },
          body: JSON.stringify({
            ...eventSummary,
            mobile_app_id: generateMobileAppId(),
            submitted_from: "OBH-APP",
          }),
        });

        console.log('📡 Response status:', response.status);
        
        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Failed: ${response.status} ${errText}`);
        }

        const result = await response.json();
        console.log('✅ Backend submission successful');

        // Verify data is saved
        const verifyData = await SecureStore.getItemAsync(`eventData_${userId}`);
        console.log('🔍 Data verification after submission:', !!verifyData);
        
        return result;
      } catch (err) {
        console.error('❌ Submission error:', err);
        throw err;
      }
    };

    const debugStorageKeys = async () => {
      try {
        const userId = await SecureStore.getItemAsync("userId");
        console.log('🐛 CURRENT userId:', userId);
        
        if (userId) {
          const storageKey = `eventData_${userId}`;
          const storedData = await SecureStore.getItemAsync(storageKey);
          console.log('🐛 STORAGE KEY:', storageKey);
          console.log('🐛 DATA EXISTS:', !!storedData);
          
          // Check ALL storage keys to see if there's leakage
          const allKeys = await SecureStore.getItemAsync('allStorageKeys');
          console.log('🐛 ALL STORED KEYS:', allKeys);
        }
      } catch (error) {
        console.error('🐛 DEBUG ERROR:', error);
      }
    };

   useEffect(() => {
      (async () => {
        console.log("🔁 Rehydrating event data on mount...");
        await loadEventData();
      })();
    }, []);

    return (
        <EventContext.Provider
              value={{
                  eventData,
                  updateEvent,
                  saveEventToBackend,
                  calculateCountdown,
                  submitEventToDesktop,
                  getEventSummary,
                  addGuest,
                  updateGuest,
                  removeGuest,
                  getGuests,
                  getGuestStats,
                  markEventAsSubmitted,
                  resetEventSubmission,
                  loadEventData,
                  loadEventForCurrentUser,
                  debugStorageKeys,
              }}
        >
              {children}
        </EventContext.Provider>
     );
};

export const useEvent = (): EventContextType => {
     const context = useContext(EventContext);
     if (!context) {
          throw new Error("useEvent must be used within an EventProvider");
     }
     return context;
};