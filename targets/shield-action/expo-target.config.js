/** 차단 화면의 "닫기" 버튼을 누르면 잠긴 앱을 닫는다 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'shield-action',
  name: 'LockginShieldAction',
  deploymentTarget: '16.4',
  frameworks: ['ManagedSettings'],
  entitlements: {
    'com.apple.developer.family-controls': true,
  },
});
