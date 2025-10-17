import React, { createContext, useContext, useState, ReactNode, useEffect } from "react";
import * as SecureStore from 'expo-secure-store';
const API_BASE = "https://ela-untraceable-foresakenly.ngrok-free.dev/api";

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

interface Venue {
  name: string;
  address: string;
}

// ... CONTEXT TYPE DEFINITION
interface EventContextType {
  eventData: Record<string, any>;
  updateEvent: (key: string, value: any) => void;
  saveEventToBackend: () => Promise<void>;
  calculateCountdown: (eventDate: string) => { days: number; hours: number; minutes: number };
  
  // ... METHODS FOR PART 2
  submitEventToDesktop: () => Promise<void>;
  getEventSummary: () => Record<string, any>;

  // ... GUEST MANAGEMENT
  addGuest: (guest: Omit<Guest, 'id'>) => void;
  updateGuest: (id: string, updates: Partial<Guest>) => void;
  removeGuest: (id: string) => void;
  getGuests: () => Guest[];
  getGuestStats: () => { total: number; accepted: number; declined: number; pending: number };

  // ... EVENT SUBMISSION (virified if submitted or not)
  hasSubmittedEvent: boolean;
  markEventAsSubmitted: () => void;
  resetEventSubmission?: () => void;
}

// ... CREATE CONTEXT
const EventContext = createContext<EventContextType | undefined>(undefined);

interface EventProviderProps {
  children: ReactNode;
}

// ... Main EventProvider component
export const EventProvider: React.FC<EventProviderProps> = ({ children }) => {
    const [eventData, setEventData] = useState<Record<string, any>>({});
    const [hasSubmittedEvent, setHasSubmittedEvent] = useState(false);

    useEffect(() => {
      const loadSubmissionStatus = async () => {
        try {
          const storedStatus = await SecureStore.getItemAsync('hasSubmittedEvent');
          if (storedStatus === 'true') {
            setHasSubmittedEvent(true);
          }
        } catch (error) {
          console.error("Error loading event submission status:", error);
        }
      };
      loadSubmissionStatus();
    }, []);

    const markEventAsSubmitted = async () => {
      setHasSubmittedEvent(true);
      await SecureStore.setItemAsync('hasSubmittedEvent', 'true');
    };

    const resetEventSubmission = async () => {
      setHasSubmittedEvent(false);
      await SecureStore.deleteItemAsync('hasSubmittedEvent');
    };

    // ... GUEST MANAGEMENT METHODS
    const addGuest = (guest: Omit<Guest, 'id'>) => {
      const newGuest: Guest = {
        ...guest,
        id: Date.now().toString()
    };
      
    // ... Update guest list
    const currentGuests = eventData.guests || [];
    const updatedGuests = [...currentGuests, newGuest];
    
    // ... Update guest count
    updateEvent('guests', updatedGuests);
    updateEvent('guestCount', updatedGuests.length);
  };

    // ... Update guest
    const updateGuest = (id: string, updates: Partial<Guest>) => {
    const currentGuests = eventData.guests || [];
    const updatedGuests = currentGuests.map((guest: Guest) => 
      guest.id === id ? { ...guest, ...updates } : guest
    );
    updateEvent('guests', updatedGuests);
  };

  // ... Remove guest
  const removeGuest = (id: string) => {
    const currentGuests = eventData.guests || [];
    const updatedGuests = currentGuests.filter((guest: Guest) => guest.id !== id);
    updateEvent('guests', updatedGuests);
    updateEvent('guestCount', updatedGuests.length);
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
      accepted: guests.filter(g => g.status === 'Accepted').length,
      declined: guests.filter(g => g.status === 'Declined').length,
      pending: guests.filter(g => g.status === 'Pending').length
    };
  };

  // ... In EventContext.tsx - make sure it's not recreating objects unnecessarily
  const updateEvent = (key: string, value: any) => {
    setEventData((prev) => {
      // ... Prevent unnecessary updates for arrays/objects
      const prevValue = prev[key];
      
      // ... shallow compare for primitives
      if (typeof value !== "object" && prevValue === value) return prev;

      // ... deep compare for arrays or objects
      if (typeof value === "object" && JSON.stringify(prevValue) === JSON.stringify(value)) {
        return prev;
      }

      return {
        ...prev,
        [key]: value,
      };
    });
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
    const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));

    // ... Return days, hours, and minutes
    return { days, hours, minutes };
  };

  // ... Save event to backend
  const saveEventToBackend = async () => {
    try {
      console.log('Saving event data to backend:', eventData);
    } catch (error) {
      console.error('Error saving event to backend:', error);
      throw error;
    }
  };

  // ... Get complete event summary for submission modal
  const getEventSummary = () => {
    const guests = eventData.guests || [];
    const guestStats = getGuestStats();
    
    return {
      // ... Part 1 Data - SETTING UP
      event_type: eventData.event_type || 'Wedding',
      event_date: eventData.event_date,
      guest_range: eventData.guest_range,
      client_name: eventData.client_name,
      package_price: eventData.package_price,
      partner_name: eventData.partner_name,
      full_client_name: eventData.full_client_name,
      formatted_event_date: eventData.formatted_event_date,
      
      // Part 2 Data - HOMEPAGE
      schedule: eventData.schedule || [],
      guests: guests,
      budget: eventData.budget || [],
      venue: eventData.venue || { name: '', address: '' },
      eSignature: eventData.eSignature || null,
      
      // Calculated fields
      totalGuests: guestStats.total,
      totalBudget: (eventData.budget || []).reduce((sum: number, expense: Expense) => sum + expense.amount, 0),
      submissionDate: new Date().toISOString(),
      mobile_app_id: generateMobileAppId(),
      submitted_from: 'OBH-APP',
    };
  };

  const generateMobileAppId = () => {
    return 'mobile-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9);
  };

  // ... Get stored token
  const getToken = async () => {
      try {
          const token = await SecureStore.getItemAsync('userToken');
          return token;
      } catch (error) {
          console.error('Error getting token:', error);
          return null;
      }
  };

  // ... Submit event to desktop application
  const submitEventToDesktop = async () => {
    try {
      const eventSummary = getEventSummary();
      const mobileAppId = generateMobileAppId();
      const token = await getToken();

      if (!token) throw { error: 'Not authenticated' };
      
      // Validate
      if (!eventSummary.eSignature) {
        throw new Error('E-Signature is required');
      }
      
      // ... Send to backend function
      const response = await fetch(`${API_BASE}/event-plans/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({
          ...eventSummary,
          mobile_app_id: mobileAppId,
          submitted_from: 'OBH-APP',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Submission failed:', response.status, errorText);
        throw new Error(`Failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log('Event submitted successfully with guest details:', result);

      await markEventAsSubmitted();

      // Optional: Verify it was saved
      const verifyStatus = await SecureStore.getItemAsync('hasSubmittedEvent');
      console.log('Verified SecureStore status:', verifyStatus);
      
      return result;
      
    } catch (error) {
      console.error('Error submitting event to desktop:', error);
      throw error;
    }
  };

  // Add function to check submission status
  const checkSubmissionStatus = async () => {
    try {
      const submitted = await SecureStore.getItemAsync('hasSubmittedEvent');
      setHasSubmittedEvent(submitted === 'true');
    } catch (error) {
      console.error('Error checking submission status:', error);
    }
  };

  const testServerConnection = async () => {
    try {
      console.log('Testing connection to:', API_BASE);
      
      // TEST A REAL ENDPOINT THAT EXISTS
      const response = await fetch(`${API_BASE}/auth`, {
        method: 'GET',
      });
      
      console.log('Connection test successful:', response.status);
      return true;
    } catch (error) {
      console.log('Connection test failed:', error);
      return false;
    }
  };

  useEffect(() => {
    testServerConnection();
  }, []);

  return (
    <EventContext.Provider value={{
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
      hasSubmittedEvent,
      markEventAsSubmitted,
      resetEventSubmission,
    }}>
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