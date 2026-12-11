import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// Change this to your PC's local IP when testing against XAMPP/PHP on Expo Go,
// e.g., "http://192.168.1.50/group5-visitor-system/api"
const API_BASE_URL = "";
const USE_MOCK_FALLBACK = true;

const ID_TYPES = [
  "Driver's License",
  "Passport",
  "National ID (PhilSys)",
  "Company / School ID",
  "Other Valid ID",
];

const MOCK_PASSES = [
  { pass_id: 1, pass_code: "PASS-01", status: "available" },
  { pass_id: 2, pass_code: "PASS-02", status: "available" },
  { pass_id: 3, pass_code: "PASS-03", status: "available" },
];

export default function WalkInScreen() {
  const [fullName, setFullName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [idType, setIdType] = useState(ID_TYPES[0]);
  const [idNumber, setIdNumber] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [hostDepartment, setHostDepartment] = useState("");
  const [purpose, setPurpose] = useState("");
  const [guardId, setGuardId] = useState("1");
  const [personalIdSurrendered, setPersonalIdSurrendered] = useState(true);

  const [passes, setPasses] = useState([]);
  const [selectedPassId, setSelectedPassId] = useState(null);
  const [loadingPasses, setLoadingPasses] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successInfo, setSuccessInfo] = useState(null);

  const fetchAvailablePasses = async () => {
    setLoadingPasses(true);
    setErrorMsg("");

    try {
      if (!API_BASE_URL && USE_MOCK_FALLBACK) {
        setPasses(MOCK_PASSES);
        setSelectedPassId((prev) => prev ?? MOCK_PASSES[0]?.pass_id ?? null);
        return;
      }

      const res = await fetch(`${API_BASE_URL}/passes.php?status=available`);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error || "Failed to load available temporary passes.");
      }

      const list = Array.isArray(json?.passes) ? json.passes : [];
      setPasses(list);
      setSelectedPassId((prev) => {
        if (prev && list.some((p) => Number(p.pass_id) === Number(prev))) {
          return prev;
        }
        return list.length > 0 ? list[0].pass_id : null;
      });
    } catch (err) {
      if (USE_MOCK_FALLBACK) {
        setPasses(MOCK_PASSES);
        setSelectedPassId((prev) => prev ?? MOCK_PASSES[0]?.pass_id ?? null);
        setErrorMsg(
          `Offline/Mock mode active (${err?.message || "API unreachable"}). Using sample passes.`
        );
      } else {
        setPasses([]);
        setSelectedPassId(null);
        setErrorMsg(err?.message || "Unable to load temporary passes.");
      }
    } finally {
      setLoadingPasses(false);
    }
  };

  useEffect(() => {
    fetchAvailablePasses();
  }, []);

  const validateForm = () => {
    const cleanName = fullName.trim();
    const cleanContact = contactNumber.trim();
    const cleanIdType = idType.trim();
    const cleanIdNumber = idNumber.trim();
    const cleanDept = hostDepartment.trim();
    const cleanPurpose = purpose.trim();
    const parsedGuardId = Number(guardId);

    if (!cleanName) return "Full name is required.";
    if (cleanName.length < 2) return "Full name must be at least 2 characters.";

    const digitsOnly = cleanContact.replace(/[^0-9+]/g, "");
    if (!cleanContact || digitsOnly.length < 7) {
      return "Enter a valid contact number (at least 7 digits).";
    }

    if (!cleanIdType) return "ID type is required.";
    if (!cleanIdNumber) return "ID number is required.";
    if (!cleanDept) return "Host department is required.";
    if (!cleanPurpose) return "Purpose of visit is required.";

    if (!Number.isInteger(parsedGuardId) || parsedGuardId <= 0) {
      return "Guard ID must be a valid positive number.";
    }

    if (!selectedPassId) {
      return "Please select an available temporary pass.";
    }

    return null;
  };

  const handleWalkInSubmit = async () => {
    setErrorMsg("");
    setSuccessInfo(null);

    const validationError = validateForm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);

    const registerPayload = {
      full_name: fullName.trim(),
      contact_number: contactNumber.trim(),
      id_type: idType.trim(),
      id_number: idNumber.trim(),
      vehicle_plate: vehiclePlate.trim() ? vehiclePlate.trim().toUpperCase() : null,
      host_department: hostDepartment.trim(),
      purpose: purpose.trim(),
      scheduled_date: new Date().toISOString().slice(0, 19).replace("T", " "),
    };

    try {
      if (!API_BASE_URL && USE_MOCK_FALLBACK) {
        const mockVisitorId = Math.floor(100 + Math.random() * 900);
        const mockAppointmentId = Math.floor(100 + Math.random() * 900);
        const mockLogId = Math.floor(100 + Math.random() * 900);
        const chosenPass = (passes ?? []).find(
          (p) => Number(p.pass_id) === Number(selectedPassId)
        );

        const remaining = (passes ?? []).filter(
          (p) => Number(p.pass_id) !== Number(selectedPassId)
        );
        setPasses(remaining);
        setSelectedPassId(remaining.length > 0 ? remaining[0].pass_id : null);

        setSuccessInfo({
          visitor_id: mockVisitorId,
          appointment_id: mockAppointmentId,
          log_id: mockLogId,
          pass_code: chosenPass?.pass_code || `Pass #${selectedPassId}`,
        });

        setFullName("");
        setContactNumber("");
        setIdNumber("");
        setVehiclePlate("");
        setHostDepartment("");
        setPurpose("");
        return;
      }

      // 1. Register visitor & create walk-in appointment
      const regRes = await fetch(`${API_BASE_URL}/register_visitor.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registerPayload),
      });
      const regJson = await regRes.json();

      if (!regRes.ok) {
        throw new Error(regJson?.error || "Visitor registration failed.");
      }

      // 2. Record time-in and issue temporary pass
      const timeInPayload = {
        visitor_id: regJson.visitor_id,
        appointment_id: regJson.appointment_id,
        pass_id: selectedPassId,
        guard_id: Number(guardId),
        registration_type: "walk_in",
        personal_id_surrendered: personalIdSurrendered ? 1 : 0,
      };

      const inRes = await fetch(`${API_BASE_URL}/time_in.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(timeInPayload),
      });
      const inJson = await inRes.json();

      if (!inRes.ok) {
        throw new Error(
          inJson?.error ||
            "Visitor registered, but issuing the pass / recording time-in failed."
        );
      }

      const chosenPass = (passes ?? []).find(
        (p) => Number(p.pass_id) === Number(selectedPassId)
      );

      setSuccessInfo({
        visitor_id: regJson.visitor_id,
        appointment_id: regJson.appointment_id,
        log_id: inJson.log_id,
        pass_code: chosenPass?.pass_code || `Pass #${selectedPassId}`,
      });

      setFullName("");
      setContactNumber("");
      setIdNumber("");
      setVehiclePlate("");
      setHostDepartment("");
      setPurpose("");

      await fetchAvailablePasses();
    } catch (err) {
      const message = err?.message || "Something went wrong during walk-in check-in.";
      setErrorMsg(message);
      Alert.alert("Walk-In Error", message);
    } finally {
      setSubmitting(false);
    }
  };

  const safePasses = Array.isArray(passes) ? passes : [];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Walk-In Visitor Registration</Text>
        <Text style={styles.subtitle}>Fast manual check-in & pass assignment</Text>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {successInfo ? (
          <View style={styles.successBox}>
            <Text style={styles.successTitle}>Walk-In Check-In Complete</Text>
            <Text style={styles.successText}>Visitor ID: #{successInfo.visitor_id}</Text>
            <Text style={styles.successText}>Log ID: #{successInfo.log_id}</Text>
            <Text style={styles.successText}>Assigned Pass: {successInfo.pass_code}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Juan Dela Cruz"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
        />

        <Text style={styles.label}>Contact Number *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., 09171234567"
          value={contactNumber}
          onChangeText={setContactNumber}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>ID Type *</Text>
        <View style={styles.chipRow}>
          {(ID_TYPES ?? []).map((type) => {
            const active = idType === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setIdType(type)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{type}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>ID Number *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter ID number"
          value={idNumber}
          onChangeText={setIdNumber}
        />

        <Text style={styles.label}>Vehicle Plate (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., ABC 1234"
          value={vehiclePlate}
          onChangeText={setVehiclePlate}
          autoCapitalize="characters"
        />

        <Text style={styles.label}>Host Department *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Registrar, IT Office, HR"
          value={hostDepartment}
          onChangeText={setHostDepartment}
        />

        <Text style={styles.label}>Purpose of Visit *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Document pickup, Inquiry"
          value={purpose}
          onChangeText={setPurpose}
        />

        <View style={styles.rowBetween}>
          <Text style={styles.label}>Available Temporary Pass *</Text>
          <TouchableOpacity onPress={fetchAvailablePasses} disabled={loadingPasses}>
            <Text style={styles.refreshLink}>{loadingPasses ? "Refreshing..." : "Refresh"}</Text>
          </TouchableOpacity>
        </View>

        {loadingPasses ? (
          <ActivityIndicator size="small" color="#1d4ed8" style={styles.loader} />
        ) : safePasses.length === 0 ? (
          <Text style={styles.emptyText}>No available temporary passes right now.</Text>
        ) : (
          <View style={styles.chipRow}>
            {safePasses.map((pass) => {
              const isSelected = Number(selectedPassId) === Number(pass.pass_id);
              return (
                <TouchableOpacity
                  key={String(pass.pass_id)}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setSelectedPassId(pass.pass_id)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                    {pass.pass_code || `Pass #${pass.pass_id}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={styles.label}>Guard ID *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., 1"
          value={guardId}
          onChangeText={setGuardId}
          keyboardType="number-pad"
        />

        <TouchableOpacity
          style={styles.toggleRow}
          onPress={() => setPersonalIdSurrendered((prev) => !prev)}
        >
          <Text style={styles.toggleText}>
            Personal ID Surrendered: {personalIdSurrendered ? "Yes" : "No"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleWalkInSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitBtnText}>Register & Time-In Visitor</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 13,
    color: "#475569",
    marginTop: 2,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1e293b",
    marginTop: 10,
    marginBottom: 4,
  },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#0f172a",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#e2e8f0",
  },
  chipActive: {
    backgroundColor: "#1d4ed8",
  },
  chipText: {
    fontSize: 13,
    color: "#1e293b",
    fontWeight: "500",
  },
  chipTextActive: {
    color: "#ffffff",
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  refreshLink: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1d4ed8",
  },
  loader: {
    marginVertical: 10,
    alignSelf: "flex-start",
  },
  emptyText: {
    fontSize: 13,
    color: "#b91c1c",
    marginTop: 4,
  },
  toggleRow: {
    marginTop: 14,
    padding: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0f172a",
  },
  submitBtn: {
    marginTop: 18,
    backgroundColor: "#1d4ed8",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  errorBox: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 13,
  },
  successBox: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  successTitle: {
    color: "#166534",
    fontWeight: "700",
    fontSize: 14,
    marginBottom: 4,
  },
  successText: {
    color: "#166534",
    fontSize: 13,
  },
});