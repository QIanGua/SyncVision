import SwiftUI

/// 设置面板
struct SettingsView: View {
    @EnvironmentObject var viewModel: BackupViewModel
    @AppStorage("enableChecksum") private var enableChecksum = true
    @AppStorage("concurrentCopies") private var concurrentCopies = 4
    
    var body: some View {
        Form {
            Section {
                Toggle(viewModel.t("enableChecksum"), isOn: $enableChecksum)
                    .onChange(of: enableChecksum) { _, newValue in
                        viewModel.settings.enableChecksum = newValue
                    }
                
                Picker(viewModel.t("concurrentCopies"), selection: $concurrentCopies) {
                    ForEach([2, 4, 8, 16], id: \.self) { count in
                        Text("\(count)").tag(count)
                    }
                }
                .onChange(of: concurrentCopies) { _, newValue in
                    viewModel.settings.concurrentCopies = newValue
                }
            } header: {
                Label("Performance", systemImage: "gauge.with.needle")
            }
            
            Section {
                Picker("Language", selection: Binding(
                    get: { viewModel.settings.language },
                    set: { viewModel.settings.language = $0 }
                )) {
                    ForEach(AppLanguage.allCases, id: \.self) { lang in
                        Text(lang.displayName).tag(lang)
                    }
                }
            } header: {
                Label("Interface", systemImage: "globe")
            }
            
            Section {
                LabeledContent("Version", value: "1.0.0")
                LabeledContent("Build", value: "SwiftUI Native")
                
                Link(destination: URL(string: "https://github.com")!) {
                    Label("GitHub", systemImage: "link")
                }
            } header: {
                Label("About", systemImage: "info.circle")
            }
        }
        .formStyle(.grouped)
        .frame(width: 400, height: 300)
        .navigationTitle(viewModel.t("settings"))
    }
}

#Preview {
    SettingsView()
        .environmentObject(BackupViewModel())
}
