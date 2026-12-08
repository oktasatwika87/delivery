#import "AppDelegate.h"

#import <React/RCTBundleURLProvider.h>
#import <React/RCTRootView.h>

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  self.moduleName = @"DeliveryMobile";
  // You can add your custom initial props in the dictionary below.
  // They will be passed down to the ViewController used by React Native.
  self.initialProps = @{};

  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

- (void)customizeRootView:(RCTRootView *)rootView
{
  // Latar akar bawaan berwarna putih dan terlihat di antara layar peluncuran
  // dan gambar pertama React, jadi disamakan dengan layar peluncuran.
  rootView.backgroundColor = [UIColor colorWithRed:18.0 / 255.0
                                           green:19.0 / 255.0
                                            blue:25.0 / 255.0
                                           alpha:1.0];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self bundleURL];
}

- (NSURL *)bundleURL
{
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

@end
