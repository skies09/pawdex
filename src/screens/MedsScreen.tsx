import React, { useEffect, useState } from "react";
import {
	View,
	Text,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	FlatList,
	ScrollView,
	KeyboardAvoidingView,
	Platform,
} from "react-native";
import { getDb } from "../db/database";
import { useDogContext } from "../context/DogContext";
import { Medication, Vaccination } from "../types";
import { colors } from "../theme/colors";
import { textStyles } from '../theme/typography';
import { BrandIcon } from "../components/BrandIcon";
import { AppDateTimePicker } from "../components/AppDateTimePicker";
import { confirmDeleteEntry, showAlert } from "../utils/showAlert";
import { EditFormBar, LogItemActions } from "../components/LogItemActions";
import {
	cancelScheduledNotification,
	ensureNotificationPermissions,
	scheduleDailyNotification,
} from "../services/notifications";

type MedsTab = "meds" | "vaccines";

function formatDateYYYYMMDD(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, "0");
	const d = String(date.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

function formatTimeHHMM(date: Date): string {
	const h = String(date.getHours()).padStart(2, "0");
	const m = String(date.getMinutes()).padStart(2, "0");
	return `${h}:${m}`;
}

const MedsScreen: React.FC = () => {
	const { dogs, currentDogId, currentDog } = useDogContext();
	const [activeTab, setActiveTab] = useState<MedsTab>("meds");
	const [meds, setMeds] = useState<Medication[]>([]);
	const [vaccines, setVaccines] = useState<Vaccination[]>([]);
	const [name, setName] = useState("");
	const [dose, setDose] = useState("");
	const [unit, setUnit] = useState("mg");
	const [notes, setNotes] = useState("");
	const [timeObj, setTimeObj] = useState<Date>(() => {
		const now = new Date();
		return new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate(),
			8,
			0,
			0,
		);
	});
	const time = formatTimeHHMM(timeObj);
	// When adding a med, which dog it's for (synced with current dog when switching from other tabs)
	const [addMedForDogId, setAddMedForDogId] = useState<string | null>(
		currentDogId,
	);

	const [vaccineName, setVaccineName] = useState("");
	const [vaccineDateObj, setVaccineDateObj] = useState<Date>(new Date());
	const vaccineDate = formatDateYYYYMMDD(vaccineDateObj);
	const [vaccineNotes, setVaccineNotes] = useState("");
	const [addVaccineForDogId, setAddVaccineForDogId] = useState<string | null>(
		currentDogId,
	);
	const [editingMedId, setEditingMedId] = useState<string | null>(null);
	const [editingVaccineId, setEditingVaccineId] = useState<string | null>(null);

	const resetMedForm = () => {
		setName("");
		setDose("");
		setUnit("mg");
		setNotes("");
		setEditingMedId(null);
		const now = new Date();
		setTimeObj(
			new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 0, 0),
		);
	};

	const resetVaccineForm = () => {
		setVaccineName("");
		setVaccineNotes("");
		setVaccineDateObj(new Date());
		setEditingVaccineId(null);
	};

	const startEditMed = (item: Medication) => {
		setEditingMedId(item.id);
		setName(item.name);
		setDose(String(item.dose));
		setUnit(item.unit);
		setNotes(item.notes ?? "");
		setAddMedForDogId(item.dogId);
		const times = item.timesOfDayJson ? JSON.parse(item.timesOfDayJson) : [];
		const timeValue = typeof times[0] === "string" ? times[0] : "08:00";
		const [hour, minute] = timeValue.split(":").map((part: string) => Number(part));
		const next = new Date();
		next.setHours(
			Number.isFinite(hour) ? hour : 8,
			Number.isFinite(minute) ? minute : 0,
			0,
			0,
		);
		setTimeObj(next);
	};

	const startEditVaccine = (item: Vaccination) => {
		setEditingVaccineId(item.id);
		setVaccineName(item.vaccineName);
		setVaccineNotes(item.notes ?? "");
		setAddVaccineForDogId(item.dogId);
		const parsed = new Date(`${item.vaccineDate}T00:00:00`);
		setVaccineDateObj(Number.isNaN(parsed.getTime()) ? new Date() : parsed);
	};

	const handleDeleteMed = (item: Medication) => {
		confirmDeleteEntry(item.name, () => {
			const db = getDb();
			db.runAsync("DELETE FROM medications WHERE id = ?", [item.id])
				.then(async () => {
					setMeds((prev) => prev.filter((med) => med.id !== item.id));
					if (editingMedId === item.id) resetMedForm();
					await cancelScheduledNotification(item.id);
				})
				.catch(() => {
					showAlert("Error", "Could not delete medication.");
				});
		});
	};

	const handleDeleteVaccine = (item: Vaccination) => {
		confirmDeleteEntry(item.vaccineName, () => {
			const db = getDb();
			db.runAsync("DELETE FROM vaccinations WHERE id = ?", [item.id])
				.then(() => {
					setVaccines((prev) =>
						prev.filter((vaccine) => vaccine.id !== item.id),
					);
					if (editingVaccineId === item.id) resetVaccineForm();
				})
				.catch(() => {
					showAlert("Error", "Could not delete vaccine.");
				});
		});
	};

	useEffect(() => {
		setAddMedForDogId((prev) => currentDogId ?? prev);
		setAddVaccineForDogId((prev) => currentDogId ?? prev);
	}, [currentDogId]);

	useEffect(() => {
		if (!currentDog) return;
		const load = async () => {
			const db = getDb();
			try {
				const rows = await db.getAllAsync<any>(
					"SELECT * FROM medications WHERE dogId = ? ORDER BY name ASC",
					[currentDog.id],
				);
				const list: Medication[] = rows.map((row: any) => ({
					id: row.id,
					dogId: row.dogId,
					name: row.name,
					dose: row.dose,
					unit: row.unit,
					scheduleType: row.scheduleType,
					timesOfDayJson: row.timesOfDayJson,
					intervalHours: row.intervalHours,
					startDate: row.startDate,
					endDate: row.endDate,
					notes: row.notes,
				}));
				setMeds(list);
			} catch {
				// ignore
			}
		};
		void load();
	}, [currentDog]);

	useEffect(() => {
		if (!currentDog) return;
		const load = async () => {
			const db = getDb();
			try {
				const rows = await db.getAllAsync<any>(
					"SELECT * FROM vaccinations WHERE dogId = ? ORDER BY vaccineDate DESC, vaccineName ASC",
					[currentDog.id],
				);
				const list: Vaccination[] = rows.map((row: any) => ({
					id: row.id,
					dogId: row.dogId,
					vaccineName: row.vaccineName,
					vaccineDate: row.vaccineDate,
					notes: row.notes,
					createdAt: row.createdAt,
				}));
				setVaccines(list);
			} catch {
				// ignore
			}
		};
		void load();
	}, [currentDog]);

	const handleAdd = async () => {
		const dogForMed =
			dogs.length >= 1 && addMedForDogId
				? (dogs.find((d) => d.id === addMedForDogId) ?? null)
				: currentDog;
		if (!dogForMed) {
			showAlert(
				"Add a dog first",
				"You need a dog profile to add medications.",
			);
			return;
		}

		const trimmedName = name.trim();
		const trimmedUnit = unit.trim();
		const numericDose = Number(dose);
		const missing: string[] = [];
		if (!trimmedName) missing.push("name");
		if (!dose.trim() || !Number.isFinite(numericDose) || numericDose <= 0) {
			missing.push("dose");
		}
		if (!trimmedUnit) missing.push("unit");

		if (missing.length > 0) {
			const fields =
				missing.length === 1
					? missing[0]
					: missing.length === 2
						? `${missing[0]} and ${missing[1]}`
						: `${missing.slice(0, -1).join(", ")}, and ${missing[missing.length - 1]}`;
			showAlert(
				"Nothing saved",
				`Please fill in the ${fields} before saving.`,
			);
			return;
		}

		const trimmedNotes = notes.trim() || null;
		const existing = editingMedId
			? meds.find((med) => med.id === editingMedId)
			: undefined;
		const id = editingMedId ?? `med_${Date.now()}`;
		const db = getDb();
		const timesOfDayJson = JSON.stringify([time]);
		const today = existing?.startDate ?? new Date().toISOString().slice(0, 10);
		const dogId = existing?.dogId ?? dogForMed.id;

		try {
			if (editingMedId) {
				await db.runAsync(
					"UPDATE medications SET name = ?, dose = ?, unit = ?, timesOfDayJson = ?, notes = ? WHERE id = ?",
					[
						trimmedName,
						numericDose,
						trimmedUnit,
						timesOfDayJson,
						trimmedNotes,
						editingMedId,
					],
				);
			} else {
				await db.runAsync(
					"INSERT INTO medications (id, dogId, name, dose, unit, scheduleType, timesOfDayJson, startDate, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
					[
						id,
						dogId,
						trimmedName,
						numericDose,
						trimmedUnit,
						"times-per-day",
						timesOfDayJson,
						today,
						trimmedNotes,
					],
				);
			}
			const item: Medication = {
				id,
				dogId,
				name: trimmedName,
				dose: numericDose,
				unit: trimmedUnit,
				scheduleType: existing?.scheduleType ?? "times-per-day",
				timesOfDayJson,
				startDate: today,
				notes: trimmedNotes,
			};
			if (dogId === currentDog?.id) {
				setMeds((prev) =>
					editingMedId
						? prev.map((med) => (med.id === editingMedId ? item : med))
						: [...prev, item],
				);
			}
		} catch {
			showAlert("Error", "Could not save medication.");
			return;
		}

		resetMedForm();

		await ensureNotificationPermissions();
		await scheduleDailyNotification({
			identifier: id,
			title: `Medication for ${dogForMed.name}`,
			body: `${trimmedName} – ${numericDose} ${trimmedUnit}`.trim(),
			hour: timeObj.getHours(),
			minute: timeObj.getMinutes(),
		});
	};

	const handleAddVaccine = async () => {
		const dogForVaccine =
			dogs.length >= 1 && addVaccineForDogId
				? (dogs.find((d) => d.id === addVaccineForDogId) ?? null)
				: currentDog;
		if (!dogForVaccine) {
			showAlert(
				"Add a dog first",
				"You need a dog profile to add vaccine dates.",
			);
			return;
		}

		const trimmedName = vaccineName.trim();
		const trimmedDate = vaccineDate.trim();
		if (!trimmedName) {
			showAlert(
				"Nothing saved",
				"Please enter a vaccine name before saving.",
			);
			return;
		}
		if (!trimmedDate) {
			showAlert(
				"Nothing saved",
				"Please choose a due date before saving.",
			);
			return;
		}

		const existing = editingVaccineId
			? vaccines.find((vaccine) => vaccine.id === editingVaccineId)
			: undefined;
		const id = editingVaccineId ?? `vax_${Date.now()}`;
		const createdAt = existing?.createdAt ?? new Date().toISOString();
		const dogId = existing?.dogId ?? dogForVaccine.id;
		const db = getDb();
		try {
			if (editingVaccineId) {
				await db.runAsync(
					"UPDATE vaccinations SET vaccineName = ?, vaccineDate = ?, notes = ? WHERE id = ?",
					[
						trimmedName,
						trimmedDate,
						vaccineNotes.trim() || null,
						editingVaccineId,
					],
				);
			} else {
				await db.runAsync(
					"INSERT INTO vaccinations (id, dogId, vaccineName, vaccineDate, notes, createdAt) VALUES (?, ?, ?, ?, ?, ?)",
					[
						id,
						dogId,
						trimmedName,
						trimmedDate,
						vaccineNotes.trim() || null,
						createdAt,
					],
				);
			}

			const item: Vaccination = {
				id,
				dogId,
				vaccineName: trimmedName,
				vaccineDate: trimmedDate,
				notes: vaccineNotes.trim() || null,
				createdAt,
			};
			if (dogId === currentDog?.id) {
				setVaccines((prev) => {
					const next = editingVaccineId
						? prev.map((vaccine) =>
								vaccine.id === editingVaccineId ? item : vaccine,
							)
						: [item, ...prev];
					return next.sort((a, b) =>
						b.vaccineDate.localeCompare(a.vaccineDate),
					);
				});
			}
		} catch {
			showAlert("Error", "Could not save vaccine date.");
			return;
		}

		resetVaccineForm();
	};

	return (
		<KeyboardAvoidingView
			style={styles.keyboardContainer}
			behavior={Platform.OS === "ios" ? "padding" : undefined}
			keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
		>
			<ScrollView
				style={styles.container}
				contentContainerStyle={styles.content}
				keyboardShouldPersistTaps="handled"
			>
				<View style={styles.titleRow}>
					<BrandIcon name="medication" size={40} />
					<Text style={styles.title}>Health</Text>
				</View>
				<View style={styles.tabs}>
					<TouchableOpacity
						style={[
							styles.tab,
							activeTab === "meds" && styles.tabActive,
						]}
						onPress={() => setActiveTab("meds")}
					>
						<Text
							style={[
								styles.tabText,
								activeTab === "meds" && styles.tabTextActive,
							]}
						>
							Medication
						</Text>
					</TouchableOpacity>
					<TouchableOpacity
						style={[
							styles.tab,
							activeTab === "vaccines" && styles.tabActive,
						]}
						onPress={() => setActiveTab("vaccines")}
					>
						<Text
							style={[
								styles.tabText,
								activeTab === "vaccines" &&
									styles.tabTextActive,
							]}
						>
							Vaccines
						</Text>
					</TouchableOpacity>
				</View>

				{activeTab === "meds" ? (
					<>
						<Text style={styles.subtitle}>
							{Platform.OS === "web"
								? "Save each medication and time. Browser reminders are limited, so keep dose times in this journal and follow your vet’s instructions."
								: "Set up simple daily reminders. For complex schedules your vet recommends, use this as a helper alongside their instructions."}
						</Text>

						<FlatList
							data={meds}
							keyExtractor={(item) => item.id}
							style={styles.list}
							scrollEnabled={false}
							ListHeaderComponent={
								<Text style={styles.listTitle}>
									Current medications
								</Text>
							}
							renderItem={({ item }) => (
								<View style={styles.listItem}>
									<View style={styles.listItemBody}>
										<Text style={styles.listItemTitle}>
											{item.name} – {item.dose} {item.unit}
										</Text>
										{item.timesOfDayJson && (
											<Text style={styles.listItemSub}>
												At:{" "}
												{JSON.parse(
													item.timesOfDayJson,
												).join(", ")}
											</Text>
										)}
										{!!item.notes && (
											<Text style={styles.listItemSub}>
												Note: {item.notes}
											</Text>
										)}
									</View>
									<LogItemActions
										onEdit={() => startEditMed(item)}
										onDelete={() => handleDeleteMed(item)}
									/>
								</View>
							)}
							ListEmptyComponent={
								<Text style={styles.emptyText}>
									No medications added yet.
								</Text>
							}
						/>

						<View style={styles.card}>
							<Text style={styles.cardTitle}>
								{editingMedId
									? "Edit medication"
									: "Add a medication"}
							</Text>
							<EditFormBar
								visible={!!editingMedId}
								onCancel={resetMedForm}
							/>
							{dogs.length >= 1 && (
								<View style={styles.forDogRow}>
									<Text style={styles.forDogLabel}>
										For dog:
									</Text>
									<ScrollView
										horizontal
										showsHorizontalScrollIndicator={false}
										contentContainerStyle={
											styles.forDogScroll
										}
										style={styles.forDogScrollView}
									>
										{dogs.map((d) => {
											const isSelected =
												d.id === addMedForDogId;
											return (
												<TouchableOpacity
													key={d.id}
													style={[
														styles.forDogChip,
														isSelected &&
															styles.forDogChipActive,
													]}
													onPress={() =>
														setAddMedForDogId(d.id)
													}
												>
													<Text
														style={[
															styles.forDogChipText,
															isSelected &&
																styles.forDogChipTextActive,
														]}
													>
														{d.name}
													</Text>
												</TouchableOpacity>
											);
										})}
									</ScrollView>
								</View>
							)}
							<TextInput
								style={styles.input}
								placeholder="Name (e.g. Pimobendan)"
								placeholderTextColor={colors.textSecondary}
								value={name}
								onChangeText={setName}
							/>
							<View style={styles.row}>
								<TextInput
									style={[styles.input, styles.rowInput]}
									placeholder="Dose"
									placeholderTextColor={colors.textSecondary}
									keyboardType="numeric"
									value={dose}
									onChangeText={setDose}
								/>
								<TextInput
									style={[styles.input, styles.rowInput]}
									placeholder="Unit (e.g. mg)"
									placeholderTextColor={colors.textSecondary}
									value={unit}
									onChangeText={setUnit}
								/>
							</View>
							<AppDateTimePicker
								mode="time"
								label="Time"
								value={timeObj}
								displayValue={time}
								onChange={setTimeObj}
							/>
							<TextInput
								style={[styles.input, styles.notesInput]}
								placeholder="Optional note — e.g. reduce dose after a number of days, add the date here"
								placeholderTextColor={colors.textSecondary}
								value={notes}
								onChangeText={setNotes}
								multiline
								textAlignVertical="top"
							/>
							<TouchableOpacity
								style={styles.primaryButton}
								onPress={handleAdd}
							>
								<Text style={styles.primaryButtonText}>
									{editingMedId
										? "Save changes"
										: "Save and schedule"}
								</Text>
							</TouchableOpacity>
						</View>
					</>
				) : (
					<>
						<FlatList
							data={vaccines}
							keyExtractor={(item) => item.id}
							style={styles.list}
							scrollEnabled={false}
							ListHeaderComponent={
								<Text style={styles.listTitle}>
									Vaccine history
								</Text>
							}
							renderItem={({ item }) => (
								<View style={styles.listItem}>
									<View style={styles.listItemBody}>
										<Text style={styles.listItemTitle}>
											{item.vaccineName} – {item.vaccineDate}
										</Text>
										{!!item.notes && (
											<Text style={styles.listItemSub}>
												{item.notes}
											</Text>
										)}
									</View>
									<LogItemActions
										onEdit={() => startEditVaccine(item)}
										onDelete={() => handleDeleteVaccine(item)}
									/>
								</View>
							)}
							ListEmptyComponent={
								<Text style={styles.emptyText}>
									No vaccines added yet.
								</Text>
							}
						/>

						<View style={styles.card}>
							<Text style={styles.cardTitle}>
								{editingVaccineId
									? "Edit vaccine"
									: "Add a vaccine"}
							</Text>
							<EditFormBar
								visible={!!editingVaccineId}
								onCancel={resetVaccineForm}
							/>
							{dogs.length >= 1 && (
								<View style={styles.forDogRow}>
									<Text style={styles.forDogLabel}>
										For dog:
									</Text>
									<ScrollView
										horizontal
										showsHorizontalScrollIndicator={false}
										contentContainerStyle={
											styles.forDogScroll
										}
										style={styles.forDogScrollView}
									>
										{dogs.map((d) => {
											const isSelected =
												d.id === addVaccineForDogId;
											return (
												<TouchableOpacity
													key={d.id}
													style={[
														styles.forDogChip,
														isSelected &&
															styles.forDogChipActive,
													]}
													onPress={() =>
														setAddVaccineForDogId(
															d.id,
														)
													}
												>
													<Text
														style={[
															styles.forDogChipText,
															isSelected &&
																styles.forDogChipTextActive,
														]}
													>
														{d.name}
													</Text>
												</TouchableOpacity>
											);
										})}
									</ScrollView>
								</View>
							)}

							<TextInput
								style={styles.input}
								placeholder="Vaccine name (e.g. Rabies)"
								placeholderTextColor={colors.textSecondary}
								value={vaccineName}
								onChangeText={setVaccineName}
							/>
							<AppDateTimePicker
								mode="date"
								label="Due date"
								value={vaccineDateObj}
								displayValue={vaccineDate}
								onChange={setVaccineDateObj}
							/>
							<TextInput
								style={styles.input}
								placeholder="Notes (optional)"
								placeholderTextColor={colors.textSecondary}
								value={vaccineNotes}
								onChangeText={setVaccineNotes}
							/>
							<TouchableOpacity
								style={styles.primaryButton}
								onPress={handleAddVaccine}
							>
								<Text style={styles.primaryButtonText}>
									{editingVaccineId
										? "Save changes"
										: "Save vaccine date"}
								</Text>
							</TouchableOpacity>
						</View>
					</>
				)}
			</ScrollView>
		</KeyboardAvoidingView>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: colors.background,
	},
	keyboardContainer: {
		flex: 1,
		backgroundColor: colors.background,
	},
	content: {
		paddingHorizontal: 16,
		paddingTop: 64,
		paddingBottom: 32,
	},
	titleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		marginBottom: 4,
	},
	title: {
		...textStyles.screenTitle,
		marginBottom: 0,
	},
	subtitle: {
		...textStyles.subtitle,
		fontSize: 14,
		marginBottom: 16,
	},
	tabs: {
		flexDirection: "row",
		backgroundColor: colors.cardBackground,
		borderRadius: 999,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: colors.border,
		padding: 4,
		marginBottom: 12,
	},
	tab: {
		flex: 1,
		paddingVertical: 10,
		borderRadius: 999,
		alignItems: "center",
	},
	tabActive: {
		backgroundColor: colors.primary,
	},
	tabText: {
		fontSize: 14,
		fontWeight: "700",
		color: colors.textSecondary,
	},
	tabTextActive: {
		color: colors.textOnPrimary,
	},
	list: {
		flex: 1,
		marginBottom: 12,
	},
	listTitle: {
		fontSize: 16,
		fontWeight: "600",
		color: colors.textPrimary,
		marginBottom: 4,
	},
	listItem: {
		paddingVertical: 8,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: colors.border,
		flexDirection: "row",
		alignItems: "flex-start",
	},
	listItemBody: {
		flex: 1,
	},
	listItemTitle: {
		fontSize: 14,
		color: colors.textPrimary,
	},
	listItemSub: {
		fontSize: 12,
		color: colors.textSecondary,
	},
	emptyText: {
		fontSize: 14,
		color: colors.textSecondary,
	},
	card: {
		backgroundColor: colors.cardBackground,
		padding: 16,
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: colors.border,
		marginBottom: 16,
	},
	cardTitle: {
		fontSize: 16,
		fontWeight: "600",
		color: colors.textPrimary,
		marginBottom: 8,
	},
	forDogRow: {
		marginBottom: 12,
	},
	forDogLabel: {
		fontSize: 14,
		color: colors.textSecondary,
		fontWeight: "600",
		marginBottom: 6,
	},
	forDogScrollView: {
		minHeight: 44,
	},
	forDogScroll: {
		flexDirection: "row",
		gap: 8,
		paddingVertical: 2,
		alignItems: "center",
	},
	forDogChip: {
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 20,
		backgroundColor: colors.background,
		borderWidth: 1,
		borderColor: colors.border,
	},
	forDogChipActive: {
		backgroundColor: colors.primary,
		borderColor: colors.primary,
	},
	forDogChipText: {
		fontSize: 14,
		fontWeight: "600",
		color: colors.textPrimary,
	},
	forDogChipTextActive: {
		color: colors.textOnPrimary,
	},
	input: {
		height: 44,
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: colors.border,
		paddingHorizontal: 12,
		backgroundColor: colors.cardBackground,
		color: colors.textPrimary,
		marginBottom: 8,
	},
	notesInput: {
		height: 72,
		paddingTop: 10,
		paddingBottom: 10,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	rowInput: {
		flex: 1,
		minWidth: 0,
	},
	primaryButton: {
		backgroundColor: colors.primary,
		paddingVertical: 10,
		borderRadius: 999,
		alignItems: "center",
	},
	primaryButtonText: {
		color: colors.textOnPrimary,
		fontWeight: "600",
	},
});

export default MedsScreen;
