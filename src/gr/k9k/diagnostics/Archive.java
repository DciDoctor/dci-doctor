package gr.k9k.diagnostics;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.OpenOption;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;

final class Archive {
    private final File root;

    Archive(File file) {
        this.root = new File(file, "History");
    }

    static boolean valid(String str) {
        return str != null && str.matches("(?:NO_VIN|[A-HJ-NPR-Z0-9]{17})/[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}_[0-9]{3}_[0-9]{1,16}");
    }

    private void write(File file, String str, String str2) throws IOException {
        File file2 = new File(file, str + ".tmp");
        Files.write(file2.toPath(), str2.getBytes(StandardCharsets.UTF_8), new OpenOption[0]);
        Files.move(file2.toPath(), new File(file, str).toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    synchronized boolean put(String str, String str2, String str3, String str4) {
        if (!valid(str) || str2 == null || str3 == null || str4 == null || str2.length() < 2) {
            return false;
        }
        try {
            File file = new File(this.root, str);
            if (!file.isDirectory() && !file.mkdirs()) {
                return false;
            }
            write(file, "scan.json", str2);
            write(file, "report.txt", str4);
            write(file, "summary.json", str3);
            return str2.equals(get(str));
        } catch (Exception e) {
            return false;
        }
    }

    synchronized String get(String str) {
        if (!valid(str)) {
            return "";
        }
        try {
            return new String(Files.readAllBytes(new File(new File(this.root, str), "scan.json").toPath()), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    synchronized String list() {
        ArrayList<String> arrayList;
        arrayList = new ArrayList<>();
        File[] fileArrListFiles = this.root.listFiles();
        if (fileArrListFiles != null) {
            for (File file : fileArrListFiles) {
                File[] fileArrListFiles2 = file.listFiles();
                if (fileArrListFiles2 != null) {
                    for (File file2 : fileArrListFiles2) {
                        String str = file.getName() + "/" + file2.getName();
                        if (valid(str) && new File(file2, "scan.json").isFile()) {
                            File file3 = new File(file2, "summary.json");
                            try {
                                if (!file3.isFile() || file3.lastModified() < new File(file2, "scan.json").lastModified()) {
                                    throw new IOException();
                                }
                                arrayList.add(new String(Files.readAllBytes(file3.toPath()), StandardCharsets.UTF_8));
                            } catch (Exception e) {
                                String str2 = get(str);
                                if (!str2.isEmpty()) {
                                    arrayList.add(str2);
                                }
                            }
                        }
                    }
                }
            }
        }
        return "[" + String.join(",", arrayList) + "]";
    }

    synchronized boolean deleteScan(String key) {
        if (!valid(key)) return false;
        try {
            File dir=new File(root,key);
            File vehicle=dir.getParentFile();
            if (Files.isSymbolicLink(vehicle.toPath()) || Files.isSymbolicLink(dir.toPath()) ||
                !dir.getCanonicalFile().equals(new File(root.getCanonicalFile(),key)) ||
                !new File(dir,"scan.json").isFile()) return false;
            // Delete only files generated for this exact scan. Never recurse into a VIN folder.
            for (String file : new String[]{"summary.json.tmp","report.txt.tmp","scan.json.tmp",
                    "summary.json","report.txt","scan.json"}) {
                Files.deleteIfExists(new File(dir,file).toPath());
            }
            dir.delete();
            vehicle.delete(); // succeeds only when no other records remain
            return !new File(dir,"scan.json").exists();
        } catch (IOException | SecurityException ex) { return false; }
    }

}
