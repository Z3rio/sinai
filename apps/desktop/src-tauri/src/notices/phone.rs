//! The iPhone's own notices (`UserNotifications`), reached through Objective-C: asking the phone's
//! leave, laying the coming notices out, and hearing that one was pressed. Nothing here knows of
//! the app around it, so it can be checked for the iPhone without the rest.
//!
//! With `snap.rs`, the only unsafe code in Sinai: an object of Apple's is made and read here.
#![allow(unsafe_code)]

use std::ptr::NonNull;
use std::sync::OnceLock;
use std::sync::mpsc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use block2::{DynBlock, RcBlock};
use objc2::rc::Retained;
use objc2::runtime::{Bool, ProtocolObject};
use objc2::{AllocAnyThread, define_class, msg_send};
use objc2_foundation::{NSError, NSObject, NSObjectProtocol, NSString};
use objc2_user_notifications::{
    UNAuthorizationOptions, UNAuthorizationStatus, UNMutableNotificationContent, UNNotification,
    UNNotificationContent, UNNotificationPresentationOptions, UNNotificationRequest,
    UNNotificationResponse, UNNotificationSettings, UNNotificationSound, UNNotificationTrigger,
    UNTimeIntervalNotificationTrigger, UNUserNotificationCenter, UNUserNotificationCenterDelegate,
};
use serde::Deserialize;

/// A notice to come: when, in milliseconds since 1970, and its two lines.
#[derive(Deserialize)]
pub struct Notice {
    pub at: f64,
    pub title: String,
    pub body: String,
}

/// Whether the phone lets Sinai show notices. It answers on a thread of its own; without an
/// answer it is taken not to.
pub fn allowed() -> bool {
    let (tell, told) = mpsc::channel();
    let answer = RcBlock::new(move |settings: NonNull<UNNotificationSettings>| {
        // SAFETY: the phone hands over its settings, which live as long as this call.
        let status = unsafe { settings.as_ref() }.authorizationStatus();
        let _ = tell.send(
            status == UNAuthorizationStatus::Authorized
                || status == UNAuthorizationStatus::Provisional
                || status == UNAuthorizationStatus::Ephemeral,
        );
    });
    UNUserNotificationCenter::currentNotificationCenter()
        .getNotificationSettingsWithCompletionHandler(&answer);
    told.recv_timeout(Duration::from_secs(5)).unwrap_or(false)
}

/// Asks the phone's leave to show notices, with their sound. The phone puts its question to the
/// reader the first time only; after that it answers as they chose. True when they may be shown.
pub fn ask() -> bool {
    let (tell, told) = mpsc::channel();
    let answer = RcBlock::new(move |granted: Bool, _error: *mut NSError| {
        let _ = tell.send(granted.as_bool());
    });
    UNUserNotificationCenter::currentNotificationCenter()
        .requestAuthorizationWithOptions_completionHandler(
            UNAuthorizationOptions::Alert | UNAuthorizationOptions::Sound,
            &answer,
        );
    // The reader may take their time over the question.
    told.recv_timeout(Duration::from_mins(2)).unwrap_or(false)
}

/// Lays out the notices to come, in place of those laid out before. The reader is in Sinai now,
/// so what the phone has already shown has done its work and is taken away with them.
pub fn set(notices: &[Notice]) {
    let center = UNUserNotificationCenter::currentNotificationCenter();
    center.removeAllPendingNotificationRequests();
    center.removeAllDeliveredNotifications();
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0.0, |since| since.as_secs_f64() * 1000.0);
    for (number, notice) in notices.iter().enumerate() {
        let after = (notice.at - now) / 1000.0;
        // The phone refuses a time that is not ahead.
        if after < 1.0 {
            continue;
        }
        let content = UNMutableNotificationContent::new();
        content.setTitle(&NSString::from_str(&notice.title));
        content.setBody(&NSString::from_str(&notice.body));
        content.setSound(Some(&UNNotificationSound::defaultSound()));
        let content: &UNNotificationContent = &content;
        let trigger =
            UNTimeIntervalNotificationTrigger::triggerWithTimeInterval_repeats(after, false);
        let trigger: &UNNotificationTrigger = &trigger;
        let request = UNNotificationRequest::requestWithIdentifier_content_trigger(
            &NSString::from_str(&format!("reminder-{number}")),
            content,
            Some(trigger),
        );
        center.addNotificationRequest_withCompletionHandler(&request, None);
    }
}

/// What to do when a notice is pressed.
static PRESSED: OnceLock<Box<dyn Fn() + Send + Sync>> = OnceLock::new();

define_class!(
    // SAFETY: `NSObject` asks nothing of its subclasses, and this one keeps nothing to let go of.
    #[unsafe(super(NSObject))]
    #[name = "SinaiNotices"]
    struct Notices;

    // SAFETY: `NSObject` is all the protocol asks for.
    unsafe impl NSObjectProtocol for Notices {}

    // SAFETY: both are the delegate's own methods, with the arguments the phone gives them, and
    // each calls what it is handed once, as the phone requires.
    unsafe impl UNUserNotificationCenterDelegate for Notices {
        /// A notice was pressed, with Sinai closed, behind another app or in front.
        #[unsafe(method(userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:))]
        fn pressed(
            &self,
            _center: &UNUserNotificationCenter,
            _response: &UNNotificationResponse,
            done: &DynBlock<dyn Fn()>,
        ) {
            if let Some(pressed) = PRESSED.get() {
                pressed();
            }
            done.call(());
        }

        /// A notice came due while Sinai was in front: it is shown all the same.
        #[unsafe(method(userNotificationCenter:willPresentNotification:withCompletionHandler:))]
        fn due(
            &self,
            _center: &UNUserNotificationCenter,
            _notice: &UNNotification,
            done: &DynBlock<dyn Fn(UNNotificationPresentationOptions)>,
        ) {
            done.call((UNNotificationPresentationOptions::Banner
                | UNNotificationPresentationOptions::List
                | UNNotificationPresentationOptions::Sound,));
        }
    }
);

/// Hears of a pressed notice from here on, and calls `pressed` for each. Once: a second call does
/// nothing.
pub fn watch(pressed: impl Fn() + Send + Sync + 'static) {
    if PRESSED.set(Box::new(pressed)).is_err() {
        return;
    }
    // SAFETY: `init` is `NSObject`'s own, on an object just allocated.
    let notices: Retained<Notices> = unsafe { msg_send![Notices::alloc(), init] };
    UNUserNotificationCenter::currentNotificationCenter()
        .setDelegate(Some(ProtocolObject::from_ref(&*notices)));
    // The phone keeps no hold on it, and it is wanted for as long as the app runs.
    std::mem::forget(notices);
}
