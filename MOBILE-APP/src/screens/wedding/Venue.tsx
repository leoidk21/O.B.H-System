import React, { useState } from "react";
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, Modal, Pressable } from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp} from "react-native-responsive-screen";
import colors from "../config/colors";
import Svg, { Path } from "react-native-svg";
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faMapMarkerAlt } from '@fortawesome/free-solid-svg-icons';
import MapView from 'react-native-maps';
import { Alert } from "react-native";

import NavigationSlider from './ReusableComponents/NavigationSlider';
import MenuBar from "./ReusableComponents/MenuBar";
import { useEvent } from '../../context/EventContext';

const Venue  = () => {
  const { eventData, updateEvent } = useEvent();

  const [venueName, setVenueName] = useState(eventData.venue?.name || '');
  const [venueAddress, setVenueAddress] = useState(eventData.venue?.address || '');

  const handleSave = () => {
    updateEvent('venue', {
      name: venueName,
      address: venueAddress
    });

    console.log('Venue saved:', { name: venueName, address: venueAddress });
    Alert.alert('Venue saved successfully!');
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <LinearGradient colors={["#FFFFFF", "#f2e8e2ff"]} style={{ flex: 1 }}>
          {/* HEADER */}
          <View>
              <NavigationSlider headerTitle="Venue" />
          </View>
          {/* HEADER */}

          {/* SEARCH BAR */}
          <View style={styles.searchBar}>
              <Text style={styles.searchBarText}>Set Your Event Venue</Text>
              <View style={styles.searchBarContainer}>
                  <TextInput
                      style={styles.searchInput}
                      placeholder="Enter a venue..."
                      value={venueName}
                      onChangeText={setVenueName}
                  />
              </View>

              <View style={styles.searchBarContainer}>
                  <FontAwesomeIcon icon={faMapMarkerAlt} size={18} color="#777" />
                  <TextInput
                      style={styles.searchInput}
                      placeholder="Address (optional)"
                      value={venueAddress}
                      onChangeText={setVenueAddress}
                  />
              </View>

              <View>
                  <TouchableOpacity 
                    onPress={handleSave} 
                    style={styles.saveButton}
                  >
                    <Text style={styles.saveButtonText}>Save Venue</Text>
                  </TouchableOpacity>
              </View>
          </View>
        </LinearGradient>
        
        <View>
          <MenuBar activeScreen={"Venue"} />
        </View>
      
      </SafeAreaView>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  searchBarContainer: {
    gap: 10,
    borderWidth: 1,
    alignSelf: "center",
    marginTop: hp("2%"),
    flexDirection: "row",
    alignItems: "center",
    borderRadius: wp("3%"),
    paddingHorizontal: wp("4%"),
    paddingVertical: hp("0.5%"),
    borderColor: colors.borderv2,
  },

  searchInput: {
    width: wp("72%"),
    height: hp("5.5%"),
  },

  searchBar: {
    marginTop: hp("3%"),
    marginBottom: hp("1%"),
    marginHorizontal: wp("6%"),
  },

  searchBarText: {
    fontSize: wp("5%"),
    fontWeight: "600",
    color: colors.black,
  },

  saveButton: {
    marginTop: hp("3%"),
    padding: wp("3.5%"),
    borderRadius: wp("2.5%"),
    backgroundColor: colors.button,
  },

  saveButtonText: {
    color: colors.white,
    textAlign: "center",
  },

  venueDetails: {
    marginTop: hp("3%"),
    marginHorizontal: wp("6%"),
    padding: wp("3%"),
    borderRadius: wp("4%"),
    backgroundColor: colors.primary,

    elevation: 3,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },

  venueText: {
    fontSize: wp("4%"),
    color: colors.black,
  },
  

});

export default Venue;