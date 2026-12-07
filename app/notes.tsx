import { useState } from "react";
import {
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

export default function NotesScreen() {
  const [note, setNote] = useState("");

  const saveNote = () => {
    if (!note.trim()) {
      Alert.alert("Catatan kosong", "Masukkan catatan terlebih dahulu.");
      return;
    }

    Alert.alert("Berhasil", "Catatan berhasil disimpan.");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Catatan</Text>

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Tuliskan catatan..."
        multiline
        style={styles.input}
      />

      <Pressable style={styles.button} onPress={saveNote}>
        <Text style={styles.buttonText}>Simpan</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 16,
  },
  input: {
    minHeight: 140,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    textAlignVertical: "top",
  },
  button: {
    marginTop: 12,
    backgroundColor: "#2563eb",
    borderRadius: 8,
    alignItems: "center",
    paddingVertical: 14,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
