import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../lib/supabase";

type Transaksi = {
  id: string;
  type: "in" | "out";
  amount: number;
  method: string | null;
  note: string | null;
  transaction_at: string;
  receipt_name: string | null;
  dompet: { name: string } | null;
};

const METHOD_LABELS: Record<string, string> = {
  cash: "Tunai / Cash",
  tunai: "Tunai / Cash",
  qris: "QRIS",
  transfer: "Transfer Bank",
  debit: "Debit / BCA",
  gopay: "GoPay",
  ovo: "OVO",
  dana: "DANA",
  credit: "Kartu Kredit",
};

function formatRupiah(value: number) {
  return "Rp " + Number(value || 0).toLocaleString("id-ID");
}

function formatTanggal(iso: string) {
  const d = new Date(iso);
  return (
    d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }) +
    ", " +
    d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
  );
}

export default function StrukScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [data, setData] = useState<Transaksi | null>(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      if (!id) {
        setError("ID transaksi tidak ditemukan.");
        setLoading(false);
        return;
      }
      const { data: row, error: err } = await supabase
        .from("transaksi")
        .select("*, dompet(name)")
        .eq("id", id)
        .single();
      if (err || !row) {
        setError("Struk tidak ditemukan. " + (err?.message || ""));
      } else {
        setData(row as Transaksi);
      }
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleBagikan() {
    if (!data) return;
    setSharing(true);
    try {
      const nomorStruk =
        "PNX-" + String(data.id).replace(/-/g, "").slice(0, 8).toUpperCase();
      const html = `
        <html><body style="font-family: Arial; padding: 24px; color: #111;">
          <h2 style="text-align: center; color: #3828D0;">PAYNEX E-WALLET</h2>
          <p style="text-align: center;">Struk Transaksi</p>
          <hr/>
          <p><b>Nomor Struk:</b> ${nomorStruk}</p>
          <p><b>Status:</b> Berhasil</p>
          <p><b>Tanggal:</b> ${formatTanggal(data.transaction_at)}</p>
          <p><b>Dompet:</b> ${data.dompet?.name || "-"}</p>
          <p><b>Jenis:</b> ${data.type === "in" ? "Cash-In (Masuk)" : "Cash-Out (Keluar)"}</p>
          <p><b>Metode:</b> ${METHOD_LABELS[String(data.method || "").toLowerCase()] || data.method || "-"}</p>
          <p><b>Catatan:</b> ${data.note || "-"}</p>
          <hr/>
          <h3 style="text-align: center;">Total: ${formatRupiah(data.amount)}</h3>
          <p style="text-align: center; color: #666;">Terima kasih telah menggunakan PayNex</p>
        </body></html>`;
      if (Platform.OS === "web") {
        await Print.printAsync({ html });
      } else {
        const file = await Print.printToFileAsync({ html });
        await Sharing.shareAsync(file.uri, {
          mimeType: "application/pdf",
          dialogTitle: "Bagikan Struk PayNex",
        });
      }
    } catch (e: any) {
      Alert.alert("Gagal membagikan struk", e?.message || "Coba lagi.");
    } finally {
      setSharing(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#3828D0" />
        <Text style={styles.loadingText}>Memuat struk...</Text>
      </SafeAreaView>
    );
  }

  if (error || !data) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorText}>
          {error || "Struk tidak ditemukan."}
        </Text>
        <TouchableOpacity style={styles.button} onPress={() => router.back()}>
          <Text style={styles.buttonText}>Kembali</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const nomorStruk =
    "PNX-" + String(data.id).replace(/-/g, "").slice(0, 8).toUpperCase();
  const isMasuk = data.type === "in";

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>{"<"} Kembali</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <Text style={styles.brand}>PAYNEX E-WALLET</Text>
          <Text style={styles.title}>Struk Transaksi</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>Berhasil</Text>
          </View>

          <Text style={styles.total}>
            {isMasuk ? "+" : "-"}
            {formatRupiah(data.amount)}
          </Text>
          <Text style={styles.jenis}>
            {isMasuk ? "Cash-In (Masuk)" : "Cash-Out (Keluar)"}
          </Text>

          <View style={styles.divider} />

          <Row label="Nomor Struk" value={nomorStruk} />
          <Row label="Tanggal" value={formatTanggal(data.transaction_at)} />
          <Row label="Dompet" value={data.dompet?.name || "-"} />
          <Row
            label="Metode"
            value={
              METHOD_LABELS[String(data.method || "").toLowerCase()] ||
              data.method ||
              "-"
            }
          />
          <Row label="Catatan" value={data.note || "-"} />
          {data.receipt_name ? (
            <Row label="Bukti" value={data.receipt_name} />
          ) : null}

          <View style={styles.divider} />
          <Row label="Total" value={formatRupiah(data.amount)} bold />
          <Text style={styles.thanks}>
            Terima kasih telah menggunakan PayNex
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, sharing && styles.buttonDisabled]}
          onPress={handleBagikan}
          disabled={sharing}
        >
          <Text style={styles.buttonText}>
            {sharing ? "Menyiapkan PDF..." : "Bagikan Struk (PDF)"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.buttonSecondary}
          onPress={() => router.replace("/(admin)/home")}
        >
          <Text style={styles.buttonSecondaryText}>Kembali ke Home</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowValueBold]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F0FC" },
  scroll: { padding: 20, paddingBottom: 32 },
  center: {
    flex: 1,
    backgroundColor: "#F3F0FC",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  back: { color: "#3828D0", fontSize: 16, fontWeight: "600", marginBottom: 16 },
  card: { backgroundColor: "#fff", borderRadius: 16, padding: 20 },
  brand: {
    textAlign: "center",
    color: "#3828D0",
    fontWeight: "800",
    letterSpacing: 1,
  },
  title: { textAlign: "center", fontSize: 18, fontWeight: "700", marginTop: 4 },
  statusBadge: {
    alignSelf: "center",
    backgroundColor: "#E7F6E9",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  statusText: { color: "#1E7A34", fontWeight: "700" },
  total: {
    textAlign: "center",
    fontSize: 30,
    fontWeight: "800",
    color: "#111",
    marginTop: 16,
  },
  jenis: { textAlign: "center", color: "#666", marginTop: 4 },
  divider: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "#C9C2E8",
    marginVertical: 16,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 10,
  },
  rowLabel: { color: "#666", flex: 1 },
  rowValue: { color: "#111", fontWeight: "500", textAlign: "right", flex: 1.4 },
  rowValueBold: { fontWeight: "800" },
  thanks: { textAlign: "center", color: "#888", fontSize: 12, marginTop: 8 },
  button: {
    backgroundColor: "#3828D0",
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  buttonSecondary: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C9C2E8",
  },
  buttonSecondaryText: { color: "#3828D0", fontWeight: "700", fontSize: 16 },
  loadingText: { marginTop: 12, color: "#666" },
  errorText: { color: "#C00", textAlign: "center", marginBottom: 16 },
});
