import ExpoModulesCore
import UIKit

public final class VirtualPetViewModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VirtualPetNativeView")
    View(VirtualPetExpoView.self) {
      Prop("profile") { (view: VirtualPetExpoView, profile: String) in
        view.profile = profile
      }
      Prop("active") { (view: VirtualPetExpoView, active: Bool) in
        view.pet.setActive(active)
      }
      OnViewDidUpdateProps { (view: VirtualPetExpoView) in
        view.pet.configure(profile: view.profile)
      }
      AsyncFunction("command") { (view: VirtualPetExpoView, action: String, value: Double) -> Bool in
        view.pet.command(action, value: value)
      }
      AsyncFunction("status") { (view: VirtualPetExpoView) -> [String: Any] in
        view.pet.status()
      }
    }
  }
}

public final class VirtualPetExpoView: ExpoView {
  fileprivate let pet = FmcMetalPetView(frame: .zero)
  fileprivate var profile = "fmc144"
  required public init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    pet.isUserInteractionEnabled = false
    addSubview(pet)
  }
  public override func layoutSubviews() {
    super.layoutSubviews()
    pet.frame = bounds
  }
}
