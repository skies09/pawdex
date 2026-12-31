import React, { createElement, useRef } from "react";
import {
	View,
	Text,
	StyleSheet,
	TouchableOpacity,
	Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import type { RootStackParamList } from "../navigation/RootNavigator";
import { colors } from "../theme/colors";
import { fonts, textStyles } from "../theme/typography";
import { showAlert } from "../utils/showAlert";

type Props = NativeStackScreenProps<RootStackParamList, "VetReportPreview">;

export default function VetReportPreviewScreen({ navigation, route }: Props) {
	const insets = useSafeAreaInsets();
	const iframeRef = useRef<HTMLIFrameElement | null>(null);
	const { html, title } = route.params;

	const handleBack = () => {
		if (navigation.canGoBack()) {
			navigation.goBack();
			return;
		}
		navigation.navigate("VetReport");
	};

	const handleDownload = () => {
		if (Platform.OS !== "web" || typeof window === "undefined") {
			showAlert("Download unavailable", "Open this report in the browser to download it.");
			return;
		}
		const frameWindow = iframeRef.current?.contentWindow;
		try {
			if (frameWindow) {
				frameWindow.focus();
				frameWindow.print();
				return;
			}
			window.print();
		} catch {
			showAlert("Could not download", "Use your browser’s print option and choose Save as PDF.");
		}
	};

	return (
		<>
			<StatusBar style="dark" />
			<View style={styles.container}>
				<View
					style={[
						styles.toolbar,
						{ paddingTop: insets.top + 8 },
					]}
				>
					<TouchableOpacity
						style={styles.backButton}
						onPress={handleBack}
						hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
						accessibilityRole="button"
						accessibilityLabel="Back to vet report"
					>
						<Ionicons
							name="chevron-back"
							size={28}
							color={colors.textPrimary}
						/>
						<Text style={styles.backLabel}>Back</Text>
					</TouchableOpacity>
					<TouchableOpacity
						style={styles.downloadButton}
						onPress={handleDownload}
						accessibilityRole="button"
						accessibilityLabel="Download PDF"
					>
						<Text style={styles.downloadLabel}>Download</Text>
					</TouchableOpacity>
				</View>
				<Text style={styles.title} numberOfLines={2}>
					{title}
				</Text>
				<View style={styles.preview}>
					{Platform.OS === "web"
						? createElement("iframe", {
								ref: iframeRef,
								title,
								srcDoc: html,
								style: {
									border: "none",
									width: "100%",
									height: "100%",
									backgroundColor: "#FFFFFF",
								},
							})
						: null}
				</View>
			</View>
		</>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: colors.background,
	},
	toolbar: {
		paddingHorizontal: 16,
		paddingBottom: 8,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		backgroundColor: colors.background,
	},
	backButton: {
		flexDirection: "row",
		alignItems: "center",
		marginLeft: -6,
		minHeight: 44,
		paddingRight: 12,
	},
	backLabel: {
		fontFamily: fonts.bodyMedium,
		fontSize: 17,
		color: colors.textPrimary,
		marginLeft: 2,
	},
	downloadButton: {
		backgroundColor: colors.primary,
		borderRadius: 10,
		paddingHorizontal: 14,
		paddingVertical: 10,
		minHeight: 44,
		justifyContent: "center",
	},
	downloadLabel: {
		color: colors.textOnPrimary,
		fontSize: 14,
		fontWeight: "600",
	},
	title: {
		...textStyles.subtitle,
		fontSize: 14,
		paddingHorizontal: 16,
		marginBottom: 8,
	},
	preview: {
		flex: 1,
		backgroundColor: colors.cardBackground,
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: colors.border,
	},
});
