import React, { createContext, useContext, useState, ReactNode, useEffect } from "react";
import * as SecureStore from 'expo-secure-store';
  const API_BASE = "https://ela-untraceable-foresakenly.ngrok-free.dev/api";

// interfaces for Part 2 data
interface EventSegment {
  name: string;
  notes: string;
  time: string;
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

// Context type definition
interface EventContextType {
  eventData: Record<string, any>;
  updateEvent: (key: string, value: any) => void;
  saveEventToBackend: () => Promise<void>;
  calculateCountdown: (eventDate: string) => { days: number; hours: number; minutes: number };
  // New methods for Part 2
  submitEventToDesktop: () => Promise<void>;
  getEventSummary: () => Record<string, any>;

  addGuest: (guest: Omit<Guest, 'id'>) => void;
  updateGuest: (id: string, updates: Partial<Guest>) => void;
  removeGuest: (id: string) => void;
  getGuests: () => Guest[];
  getGuestStats: () => { total: number; accepted: number; declined: number; pending: number };
}

const EventContext = createContext<EventContextType | undefined>(undefined);

interface EventProviderProps {
  children: ReactNode;
}

// Main EventProvider component
export const EventProvider: React.FC<EventProviderProps> = ({ children }) => {
  const [eventData, setEventData] = useState<Record<string, any>>({});

  // GUEST MANAGEMENT METHODS
    const addGuest = (guest: Omit<Guest, 'id'>) => {
    const newGuest: Guest = {
      ...guest,
      id: Date.now().toString()
    };
    
    const currentGuests = eventData.guests || [];
    const updatedGuests = [...currentGuests, newGuest];
    
    updateEvent('guests', updatedGuests);
    updateEvent('guestCount', updatedGuests.length);
  };

    const updateGuest = (id: string, updates: Partial<Guest>) => {
    const currentGuests = eventData.guests || [];
    const updatedGuests = currentGuests.map((guest: Guest) => 
      guest.id === id ? { ...guest, ...updates } : guest
    );
    updateEvent('guests', updatedGuests);
  };

  const removeGuest = (id: string) => {
    const currentGuests = eventData.guests || [];
    const updatedGuests = currentGuests.filter((guest: Guest) => guest.id !== id);
    updateEvent('guests', updatedGuests);
    updateEvent('guestCount', updatedGuests.length);
  };

  const getGuests = (): Guest[] => {
    return eventData.guests || [];
  };

  const getGuestStats = () => {
    const guests = getGuests();
    return {
      total: guests.length,
      accepted: guests.filter(g => g.status === 'Accepted').length,
      declined: guests.filter(g => g.status === 'Declined').length,
      pending: guests.filter(g => g.status === 'Pending').length
    };
  };

  // In EventContext.tsx - make sure it's not recreating objects unnecessarily
  const updateEvent = (key: string, value: any) => {
    setEventData((prev) => {
      // Prevent unnecessary updates for arrays/objects
      const prevValue = prev[key];

      // shallow compare for primitives
      if (typeof value !== "object" && prevValue === value) return prev;

      // deep compare for arrays or objects
      if (typeof value === "object" && JSON.stringify(prevValue) === JSON.stringify(value)) {
        return prev;
      }

      return {
        ...prev,
        [key]: value,
      };
    });
  };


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

  const saveEventToBackend = async () => {
    try {
      console.log('Saving event data to backend:', eventData);
      // Your existing backend sync logic
    } catch (error) {
      console.error('Error saving event to backend:', error);
      throw error;
    }
  };

  // NEW: Get complete event summary for submission modal
  const getEventSummary = () => {
    const guests = eventData.guests || [];
    const guestStats = getGuestStats();
    
    return {
      // Part 1 Data
      event_type: eventData.event_type || 'Wedding',
      event_date: eventData.event_date,
      guest_range: eventData.guest_range,
      client_name: eventData.client_name,
      package_price: eventData.package_price,
      partner_name: eventData.partner_name,
      full_client_name: eventData.full_client_name,
      formatted_event_date: eventData.formatted_event_date,
      
      // Part 2 Data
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
      submitted_from: 'OBH-APP'
    };
  };

  const generateMobileAppId = () => {
    return 'mobile-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9);
  };

  // Get stored token
  const getToken = async () => {
      try {
          const token = await SecureStore.getItemAsync('userToken');
          return token;
      } catch (error) {
          console.error('Error getting token:', error);
          return null;
      }
  };

  // NEW: Submit event to desktop application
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
      
      // Send to backend - now includes detailed guest data
      const response = await fetch(`${API_BASE}/event-plans/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...eventSummary,
          mobile_app_id: mobileAppId,
          submitted_from: 'OBH-APP',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Submission failed:', response.status, errorText);
        throw new Error(`Failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log('Event submitted successfully with guest details:', result);
      return result;
      
    } catch (error) {
      console.error('Error submitting event to desktop:', error);
      throw error;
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
    // Test server connection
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
      getGuestStats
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