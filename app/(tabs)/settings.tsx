import { Stack } from "expo-router";
import { Plus, Trash2 } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Picker } from "@react-native-picker/picker";

import { COUNTRY_CURRENCY_OPTIONS, formatCategoryLabel, getCurrencyByCountry, THEME } from "@/constants/expense";
import { useExpenseStore } from "@/providers/expense-provider";

export default function SettingsScreen() {

  const {
    settings,
    setTravelLocation,
    setCountry,
    setCurrency,
    setAiSuggestionsEnabled,
    addCategory,
    updateCategory,
    removeCategory,
  } = useExpenseStore();

  const [travelLocationDraft, setTravelLocationDraft] = useState(settings.travelLocation);
  const [newCategory, setNewCategory] = useState("");
  const [editingCategoryIndex, setEditingCategoryIndex] = useState<number | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState("");

  const canAddCategory = useMemo(() => newCategory.trim().length > 0, [newCategory]);

  const onCountryChange = useCallback((code: string) => {
    setCountry(code);
    const currency = getCurrencyByCountry(code);
    if (currency) setCurrency(currency);
  }, []);

  const onSaveLocation = useCallback(() => {
    setTravelLocation(travelLocationDraft);
    Alert.alert("Updated", "Location saved.");
  }, [travelLocationDraft]);

  const onAddCategory = useCallback(() => {
    const value = newCategory.trim().toLowerCase();
    if (!value) return;

    if (settings.categories.includes(value)) {
      Alert.alert("Category exists");
      return;
    }

    addCategory(value);
    setNewCategory("");
  }, [newCategory, settings.categories]);

  const onStartEditCategory = (index: number) => {
    setEditingCategoryIndex(index);
    setEditingCategoryValue(settings.categories[index]);
  };

  const onSaveEditCategory = () => {

    if (editingCategoryIndex === null) return;

    const normalized = editingCategoryValue.trim().toLowerCase();
    if (!normalized) return;

    updateCategory(editingCategoryIndex, normalized);
    setEditingCategoryIndex(null);
  };

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: "Settings" }} />

      <ScrollView contentContainerStyle={styles.content}>

        {/* COUNTRY */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Country</Text>

          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={settings.country}
              onValueChange={onCountryChange}
              style={styles.picker}
              dropdownIconColor={THEME.text}
            >
              {COUNTRY_CURRENCY_OPTIONS.map(option => (
                <Picker.Item
                  key={option.code}
                  label={option.country}
                  value={option.code}
                />
              ))}
            </Picker>
          </View>
        </View>

        {/* CITY */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>City</Text>

          <TextInput
            value={travelLocationDraft}
            onChangeText={setTravelLocationDraft}
            placeholder="Dubai, Tokyo, Paris"
            placeholderTextColor={THEME.textMuted}
            style={styles.input}
          />

          <Pressable style={styles.primaryButton} onPress={onSaveLocation}>
            <Text style={styles.primaryButtonText}>Save</Text>
          </Pressable>
        </View>

        {/* CURRENCY */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Currency</Text>

          <View style={styles.currencyBox}>
            <Text style={styles.currencyText}>
              {settings.currency}
            </Text>
          </View>
        </View>

        {/* AI */}
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <Text style={styles.sectionTitle}>AI Suggestions</Text>
            <Switch
              value={settings.aiSuggestionsEnabled}
              onValueChange={setAiSuggestionsEnabled}
            />
          </View>
        </View>

        {/* CATEGORIES */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Categories</Text>

          <View style={styles.addRow}>
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="Add category"
              placeholderTextColor={THEME.textMuted}
              style={styles.input}
            />

            <TouchableOpacity
              onPress={onAddCategory}
              disabled={!canAddCategory}
              style={styles.addBtn}
            >
              <Plus size={18} color="#000"/>
            </TouchableOpacity>
          </View>

          {settings.categories.map((cat, i) => {

            const editing = editingCategoryIndex === i;

            return (
              <View key={i} style={styles.categoryRow}>

                {editing ? (
                  <TextInput
                    value={editingCategoryValue}
                    onChangeText={setEditingCategoryValue}
                    style={styles.input}
                  />
                ) : (
                  <Text style={styles.categoryName}>
                    {formatCategoryLabel(cat)}
                  </Text>
                )}

                <View style={styles.rowBtns}>

                  {editing ? (
                    <TouchableOpacity onPress={onSaveEditCategory}>
                      <Text style={styles.edit}>Save</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={() => onStartEditCategory(i)}>
                      <Text style={styles.edit}>Edit</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity onPress={() => removeCategory(cat)}>
                    <Trash2 size={16} color={THEME.danger}/>
                  </TouchableOpacity>

                </View>
              </View>
            );
          })}
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({

  root:{
    flex:1,
    backgroundColor:THEME.bg
  },

  content:{
    padding:16,
    gap:12
  },

  card:{
    backgroundColor:THEME.card,
    borderRadius:14,
    padding:14,
    gap:10
  },

  sectionTitle:{
    color:THEME.text,
    fontWeight:"800",
    fontSize:16
  },

  input:{
    backgroundColor:"#0F1E31",
    borderRadius:10,
    borderWidth:1,
    borderColor:"#28486B",
    padding:10,
    color:THEME.text
  },

  primaryButton:{
    backgroundColor:THEME.accent,
    borderRadius:10,
    padding:10,
    alignItems:"center"
  },

  primaryButtonText:{
    fontWeight:"700"
  },

  pickerWrapper:{
    borderWidth:1,
    borderColor:"#28486B",
    borderRadius:10
  },

  picker:{
    color:THEME.text
  },

  currencyBox:{
    backgroundColor:"#0F1E31",
    padding:12,
    borderRadius:10
  },

  currencyText:{
    color:THEME.text,
    fontWeight:"700",
    fontSize:16
  },

  switchRow:{
    flexDirection:"row",
    justifyContent:"space-between",
    alignItems:"center"
  },

  addRow:{
    flexDirection:"row",
    gap:10
  },

  addBtn:{
    backgroundColor:THEME.accent,
    width:40,
    justifyContent:"center",
    alignItems:"center",
    borderRadius:10
  },

  categoryRow:{
    flexDirection:"row",
    justifyContent:"space-between",
    alignItems:"center",
    marginTop:8
  },

  categoryName:{
    color:THEME.text,
    fontWeight:"600"
  },

  rowBtns:{
    flexDirection:"row",
    gap:10,
    alignItems:"center"
  },

  edit:{
    color:THEME.accent
  }

});