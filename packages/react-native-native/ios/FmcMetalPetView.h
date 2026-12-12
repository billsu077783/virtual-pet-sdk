#import <UIKit/UIKit.h>
NS_ASSUME_NONNULL_BEGIN
@interface FmcMetalPetView : UIView
- (void)configureProfile:(NSString*)profile NS_SWIFT_NAME(configure(profile:));
- (void)setPetActive:(BOOL)active NS_SWIFT_NAME(setActive(_:));
- (BOOL)sendCommand:(NSString*)action value:(double)value NS_SWIFT_NAME(command(_:value:));
- (NSDictionary<NSString*,id>*)petStatus NS_SWIFT_NAME(status());
- (void)close;
@end
NS_ASSUME_NONNULL_END
