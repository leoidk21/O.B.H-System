import React, { createContext, useContext, useState, ReactNode, useEffect, useRef } from "react";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = "https://ela-untraceable-foresakenly.ngrok-free.dev/api";

// Storage keys
const eventKeyFor = (userId: string) => `eventData_${userId}`;
const flagKeyFor = (userId: string) => `hasSubmittedEvent_${userId}`;

interface EventStatus {
  status: 'Pending' | 'Approved' | 'Rejected' | 'Completed';
}

// Interfaces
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

interface EventContextType {
    eventData: Record<string, any>;
    updateEvent: (key: string, value: any) => Promise<void>;
    saveEventToBackend: () => Promise<void>;
    calculateCountdown: (eventDate: string) => {
      days: number;
      hours: number;
      minutes: number;
    };
    submitEventToDesktop: () => Promise<void>;
    getEventSummary: () => Record<string, any>;
    addGuest: (guest: Omit<Guest, "id">) => void;
    updateGuest: (id: string, updates: Partial<Guest>) => void;
    removeGuest: (id: string) => void;
    getGuests: () => Guest[];
    getGuestStats: () => {
      total: number;
      accepted: number;
      declined: number;
      pending: number;
    };
    markEventAsSubmitted: () => Promise<void>;
    resetEventSubmission: () => Promise<void>;
    loadEventData: () => Promise<void>;
    isEventSubmitted: () => Promise<boolean>;
    debugStorageKeys: () => Promise<void>;

    eventStatus: string;
    refreshEventStatus: () => Promise<void>;
    
    // Add this new property
    recoverEventData: () => Promise<boolean>;
}

const EventContext = createContext<EventContextType | undefined>(undefined);

interface EventProviderProps {
  children: ReactNode;
}

export const EventProvider: React.FC<EventProviderProps> = ({ children }) => {
  const [eventData, setEventData] = useState<Record<string, any>>({});
  const [isInitialized, setIsInitialized] = useState(false);
  const [eventStatus, setEventStatus] = useState<string>('Pending');
  const [isLoading, setIsLoading] = useState(false);

    // Use ref to track current operation and prevent race conditions
  const operationInProgress = useRef(false);
  const dataVersion = useRef(0);

  // 🔒 Enhanced load event data with locking mechanism
  const loadEventData = async (forceReload = false) => {
    if (operationInProgress.current && !forceReload) {
      console.log('⏳ Operation already in progress, skipping load');
      return;
    }

    try {
      operationInProgress.current = true;
      setIsLoading(true);
      
      const userId = await SecureStore.getItemAsync("userId");
      console.log('👤 Loading event data for userId:', userId);
      
      if (!userId) {
        console.log('❌ No userId found, setting empty data');
        setEventData({});
        return;
      }

      // Read from AsyncStorage
      const eventDataString = await AsyncStorage.getItem(eventKeyFor(userId));
      console.log('📦 Retrieved event data:', eventDataString ? `Length: ${eventDataString.length}` : 'NULL');
      
      if (eventDataString) {
        try {
          const parsedData = JSON.parse(eventDataString);
          
          // Validate data structure
          if (parsedData && typeof parsedData === 'object') {
            console.log('✅ Loaded event data keys:', Object.keys(parsedData));
            setEventData(parsedData);
            dataVersion.current++;
          } else {
            console.warn('⚠️ Invalid data structure, resetting');
            await AsyncStorage.removeItem(eventKeyFor(userId));
            setEventData({});
          }
        } catch (parseError) {
          console.error('❌ Data corruption detected, resetting storage');
          await AsyncStorage.removeItem(eventKeyFor(userId));
          setEventData({});
        }
      } else {
        console.log('📭 No event data found, setting empty object');
        setEventData({});
      }
    } catch (error) {
      console.error('❌ Error loading event data:', error);
      // Don't reset data on error, keep existing data
    } finally {
      operationInProgress.current = false;
      setIsLoading(false);
    }
  };

  // Enhanced update event with queue mechanism
  const updateEvent = async (key: string, value: any) => {
    // Wait if operation is in progress
    while (operationInProgress.current) {
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 100));
    }

    const userId = await SecureStore.getItemAsync("userId");
    if (!userId) {
      console.log('❌ No userId found for update');
      return;
    }

    try {
      operationInProgress.current = true;
      
      // Always read fresh data from storage first
      const existingDataString = await AsyncStorage.getItem(eventKeyFor(userId));
      const existingData = existingDataString ? JSON.parse(existingDataString) : {};
      
      console.log("📖 Storage currently has", Object.keys(existingData).length, "keys for user:", userId);
      console.log("🔄 Updating key:", key, "with value:", value);

      let newData;
      
      if (key === "guests_and_count" && typeof value === "object") {
        newData = { 
          ...existingData,
          guests: value.guests,
          guestCount: value.guestCount 
        };
      } else {
        newData = { ...existingData, [key]: value };
      }

      console.log("🆕 New data will have", Object.keys(newData).length, "keys");

      // Update React state
      setEventData(newData);

      // Save to AsyncStorage with error handling
      try {
        await AsyncStorage.setItem(eventKeyFor(userId), JSON.stringify(newData));
        dataVersion.current++;
        console.log("💾 Saved to AsyncStorage for user:", userId, "Version:", dataVersion.current);
      } catch (storageError) {
        console.error("❌ AsyncStorage save failed:", storageError);
        // Try to recover by saving to a backup key
        await AsyncStorage.setItem(`${eventKeyFor(userId)}_backup`, JSON.stringify(newData));
      }
      
    } catch (error) {
      console.error("❌ Failed to update event:", error);
    } finally {
      operationInProgress.current = false;
    }
  };

  // Mark event as submitted (small flag in SecureStore)
  const markEventAsSubmitted = async () => {
    const userId = await SecureStore.getItemAsync("userId");
    if (!userId) return;
    await SecureStore.setItemAsync(flagKeyFor(userId), "true");
    console.log('✅ Event marked as submitted');
  };

  // Check if event was submitted
  const isEventSubmitted = async (): Promise<boolean> => {
    const userId = await SecureStore.getItemAsync("userId");
    if (!userId) return false;
    const flag = await SecureStore.getItemAsync(flagKeyFor(userId));
    return flag === 'true';
  };

  // Reset event submission
  const resetEventSubmission = async () => {
    const userId = await SecureStore.getItemAsync("userId");
    if (!userId) return;
    
    setEventData({});
    await Promise.all([
      SecureStore.deleteItemAsync(flagKeyFor(userId)),
      AsyncStorage.removeItem(eventKeyFor(userId)),
    ]);
    console.log('🔄 Event data reset');
  };

  const refreshEventStatus = async () => {
    try {
      const userId = await SecureStore.getItemAsync("userId");
      const token = await SecureStore.getItemAsync("userToken");
      
      if (!userId || !token) {
        console.log('❌ No user ID or token found');
        return;
      }

      const response = await fetch(`${API_BASE}/event-plans/status`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "ngrok-skip-browser-warning": "true",
        },
      });

      if (response.ok) {
        const statusData = await response.json();
        
        const newStatus = statusData.status || 'Pending';
        setEventStatus(newStatus);
        
      } else {
        console.log('Server response not OK:', response.status);
        // If server returns 404, set to 'Not Found' or keep current
        if (response.status === 404) {
          setEventStatus('Not Found');
        }
      }
    } catch (error) {
      console.error('❌ Error refreshing event status:', error);
    }
  };

  // Guest management
  const addGuest = (guest: Omit<Guest, "id">) => {
    console.log('👥 ADD GUEST - Before:', eventData.guests?.length || 0);
    
    const newGuest: Guest = {
      ...guest,
      id: Date.now().toString(),
    };

    const currentGuests = eventData.guests || [];

    if (currentGuests.find((g: Guest) => g.name === guest.name && g.inviteLink === guest.inviteLink)) {
      console.log('⚠️ Guest already exists');
      return;
    }

    const updatedGuests = [...currentGuests, newGuest];

    console.log('👥 ADD GUEST - After:', updatedGuests.length);

    updateEvent("guests_and_count", {
      guests: updatedGuests,
      guestCount: updatedGuests.length
    });
  };

  const updateGuest = (id: string, updates: Partial<Guest>) => {
    console.log('👥 UPDATE GUEST - ID:', id, 'Updates:', updates);

    const currentGuests = eventData.guests || [];
    const updatedGuests = currentGuests.map((guest: Guest) =>
      guest.id === id ? { ...guest, ...updates } : guest
    );

    updateEvent("guests", updatedGuests);
  };

  const removeGuest = (id: string) => {
    console.log('👥 REMOVE GUEST - ID:', id);
    
    const currentGuests = eventData.guests || [];
    const updatedGuests = currentGuests.filter((guest: Guest) => guest.id !== id);
    
    console.log('👥 REMOVE GUEST - Before:', currentGuests.length, 'After:', updatedGuests.length);

    updateEvent("guests_and_count", {
      guests: updatedGuests,
      guestCount: updatedGuests.length
    });
  };

  const getGuests = (): Guest[] => {
    return eventData.guests || [];
  };

  const getGuestStats = () => {
    const guests = getGuests();
    return {
      total: guests.length,
      accepted: guests.filter((g) => g.status === "Accepted").length,
      declined: guests.filter((g) => g.status === "Declined").length,
      pending: guests.filter((g) => g.status === "Pending").length,
    };
  };

  // Calculate countdown
  const calculateCountdown = (eventDate: string) => {
    const now = new Date().getTime();
    const eventTime = new Date(eventDate).getTime();
    const difference = eventTime - now;

    if (difference <= 0) {
      return { days: 0, hours: 0, minutes: 0 };
    }

    const days = Math.floor(difference / (1000 * 60 * 60 * 24));
    const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));

    return { days, hours, minutes };
  };

  // Placeholder for backend save
  const saveEventToBackend = async () => {
    try {
      console.log("📤 Event data ready for backend:", Object.keys(eventData));
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  };

  // Get event summary
  const getEventSummary = () => {
    const guests = eventData.guests || [];
    const guestStats = getGuestStats();
    const budgetArray = eventData.budget || [];

    const totalBudget = budgetArray.reduce(
      (sum: number, expense: Expense) => sum + (expense.amount || 0),
      0
    );

    return {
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
      schedule: eventData.schedule || [],
      guests: guests,
      budget: eventData.budget || [],
      eSignature: eventData.eSignature || null,
      totalGuests: guestStats.total,
      totalBudget: totalBudget,
      submissionDate: new Date().toISOString(),
      mobile_app_id: generateMobileAppId(),
      submitted_from: "OBH-APP",
    };
  };

  const generateMobileAppId = () => {
    return "mobile-" + Date.now() + "-" + Math.random().toString(36).substring(2, 9);
  };

  // Submit to desktop
  const submitEventToDesktop = async () => {
    try {
      console.log('🚀 Starting submission...');
      
      const userId = await SecureStore.getItemAsync("userId");
      const token = await SecureStore.getItemAsync("userToken");

      if (!token) throw { error: "Not authenticated" };
      
      const eventSummary = getEventSummary();
      
      if (!eventSummary.eSignature) throw new Error("E-Signature required");

      console.log('🌐 Sending to backend...');
      const response = await fetch(`${API_BASE}/event-plans/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify(eventSummary),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Failed: ${response.status} ${errText}`);
      }

      const result = await response.json();
      console.log('✅ Submission successful');
      
      await markEventAsSubmitted();

      return result;
    } catch (err) {
      console.error('❌ Submission error:', err);
      throw err;
    }
  };

  useEffect(() => {
    const initializeEventContext = async () => {
      const userId = await SecureStore.getItemAsync("userId");
      const token = await SecureStore.getItemAsync("userToken");

      if (!userId || !token) {
        console.log('❌ No user credentials found, skipping load');
        setIsInitialized(true);
        return;
      }

      console.log(`👤 Initializing for user ${userId}`);
      
      // Load data first, then refresh status
      await loadEventData();
      await refreshEventStatus();
      
      setIsInitialized(true);
      console.log('✅ Event context initialized');
    };

    initializeEventContext();
  }, []);

  // Recover event data
  const recoverEventData = async () => {
    try {
      const userId = await SecureStore.getItemAsync("userId");
      if (!userId) return false;

      // Try to load from backup
      const backupData = await AsyncStorage.getItem(`${eventKeyFor(userId)}_backup`);
      if (backupData) {
        console.log('🔄 Recovering data from backup');
        const parsedData = JSON.parse(backupData);
        setEventData(parsedData);
        await AsyncStorage.setItem(eventKeyFor(userId), backupData);
        await AsyncStorage.removeItem(`${eventKeyFor(userId)}_backup`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('❌ Recovery failed:', error);
      return false;
    }
  };

  // Debug function
  const debugStorageKeys = async () => {
    try {
      const userId = await SecureStore.getItemAsync("userId");
      console.log('🐛 UserId:', userId);
      
      if (userId) {
        const stored = await AsyncStorage.getItem(eventKeyFor(userId));
        console.log('🐛 AsyncStorage data exists:', !!stored);
        
        if (stored) {
          const parsed = JSON.parse(stored);
          console.log('🐛 Keys:', Object.keys(parsed));
        }
      }
    } catch (error) {
      console.error('🐛 Debug error:', error);
    }
  };

  return (
    <EventContext.Provider
      value={{
        eventData,
        updateEvent,
        eventStatus,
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
        loadEventData: () => loadEventData(true),
        isEventSubmitted,
        debugStorageKeys,
        refreshEventStatus,
        recoverEventData,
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