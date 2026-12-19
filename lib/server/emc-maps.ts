// Map UIDs of EMC seasons 1 to 8, from the campaigns of the "Eclipse Event" club.
// Season 7 only reused maps from earlier seasons.
const SEASONS: string[][] = [
  // Season 1
  [
    "L98ZuUUYlESKtEjEcPKgSdEje5l",
    "JyDlrRBoklaaeXJDvZO_cVlg2G7",
    "uDzMPR3DZviFJYUrfd3gN7PNao2",
    "xvokHWcFQJxenMH5d1L_RbMS8l7",
    "x2wj1roFTQYuerl_bKhc71dbP8f",
    "PlahKKXhJ93z68CC5V4QJgrrL3a",
    "PWryGkSytADhc7jM6jOiTHm0CRl",
  ],
  // Season 2
  [
    "xDxQzwQmPasGTUTlXHQqutNqln4",
    "sfk9YsiD0fGCS7Ni_R4e8RGvAq",
    "0zlkOdfQ481FQlTIOKuzqEJPetb",
    "0A0jlex1s1t_Uxgus5hGNJR0ZC6",
    "1oQ2ofbPJ5UCwKJBR5OpiQOnv0c",
    "sQnzs2jxJ6l0cG5DQWVUFtIDAc",
    "Jm4dZW0Kj0iTSCkA0iFGZigK4_8",
  ],
  // Season 3
  [
    "f75Qw1_yxuuAWsxX__cSceyft55",
    "oV9H0TUeI2D9Lqw9fZ1I7Ch9lg7",
    "gGWoWQlPpoIizwiycoLKYyHVbm2",
    "FhFXv_6089djrRL6y2mb7C0uxk5",
    "yQHWrvOzAR9FvocjK_yZeidjGMb",
    "04sxyfO97xACHk_dUNjnA5RRYOi",
    "2zSFq54CLEBk4ivZxrpIp6SCwsd",
    "QpahXKAxLZPg6eI7P8d5AhrPPJm",
    "0qBVX0qP14kBLmmine_KVnaAsZ3",
    "hTWDuOFsBheaHbK5XZZ5yrAI9G5",
    "Pm_t5050WBWFppm2wc2mLoZTIMl",
  ],
  // Season 4
  [
    "SV1myowRThVb3dHfStEwC0RMhug",
    "Ky_9uFXfnpQdcclEUbwbodYRAfb",
    "msNYPsCIK0UMJIKdflhJ__xqSw1",
    "fVQCVZUC86DLREy_1ouSnmjyR0g",
    "UtD52f_AoVbfLaJSS9SEJSY_Pq",
    "TBmcQLicxBh7EzkrA6dR5o2Xhn8",
    "EEf0ZTC5I6P9kDiA35iZzjRV6J6",
    "SwZPDurEs4y9QQ_rQDV7RSrllg7",
    "WKikgILBmYPjYJ03HLgnExQRiRk",
    "W6s_XvR4Lw1NOAm1WCviXlvBWa3",
    "mDrE2WAx2b12w95QligWyLjNg7f",
  ],
  // Season 5
  [
    "fM8sjdftr6VR_DVWsI_TJFfTERh",
    "78jJ1GQ9pyk9RkSPAlXDPW4lkA5",
    "oyfQXCs8v_R_98AJWDOtWvnUq8j",
    "F_AECvcrLZ19SMHVPNtUHjRl5D4",
    "tCxKX1LCkaJ6PRq9JQ_2Br3AH2e",
    "PyLGOdosmC_EjGoL5sOLFjFAEWb",
    "vlWDfDPRtvSXzYJayvf42vQz5q",
    "6sbXdlVM5nEOwISLPOtWm9RbzW",
    "HxqgQkvRDW0_z83PrrzQfoRvZp",
  ],
  // Season 6
  [
    "9wUQKykONfeQxFOA4RId3J_eW6m",
    "VGK8pcenLhUGdX0kqG0rIYDU0e5",
    "UWmyZd2VbYaBCj3H1zaJC_Q8h2e",
    "wTPaIs2vCmUb7tqkqjX7U0icx8d",
    "ON2HZUwd4eY59DW_ZOTJo6yKqc8",
    "NKI7kgWKaArBI0Chh1GoXvoU6T3",
    "62sWUm7pkYTiZoogRm8MP58DU8b",
    "CVRxw93YbFtGRG9XyTZTDVl0r9g",
    "CKLLX3jrrthQmSKhLChCUwfzFF",
  ],
  // Season 7
  [
    "gGWoWQlPpoIizwiycoLKYyHVbm2",
    "W6s_XvR4Lw1NOAm1WCviXlvBWa3",
    "HxqgQkvRDW0_z83PrrzQfoRvZp",
    "L98ZuUUYlESKtEjEcPKgSdEje5l",
    "msNYPsCIK0UMJIKdflhJ__xqSw1",
    "SwZPDurEs4y9QQ_rQDV7RSrllg7",
    "ON2HZUwd4eY59DW_ZOTJo6yKqc8",
    "6sbXdlVM5nEOwISLPOtWm9RbzW",
    "xDxQzwQmPasGTUTlXHQqutNqln4",
    "Ky_9uFXfnpQdcclEUbwbodYRAfb",
    "UWmyZd2VbYaBCj3H1zaJC_Q8h2e",
    "QpahXKAxLZPg6eI7P8d5AhrPPJm",
    "oyfQXCs8v_R_98AJWDOtWvnUq8j",
    "NKI7kgWKaArBI0Chh1GoXvoU6T3",
  ],
  // Season 8
  [
    "oKrAcFbncS4FpLN4qPqLnHCfC87",
    "DanGqkD7pawaG2ImIU7gajhayW4",
    "zKjPuuAS5Ci_VtoQGJxiQZya_Kd",
    "D1d5V5Rw0swP1_JvdnvlJDy4aR3",
    "nZGvfoCPSKN67MQh_CxD9v_BcTf",
    "XEi1HTCr1JTqj7Z4G5ggxUu1Q7k",
    "DyORsCxHVVcNXZ9FVMuAgxMcWKl",
    "D1wNvCRaFeqnhbDnFIU6YpXu7d9",
    "m_kSudVBUKOF2BUf3dVfiCcEBa5",
    "eFlAb00J0qPVAbWHvvdLnQJTr2a",
  ],
]

// Year each season was played
const YEARS = [2021, 2022, 2022, 2023, 2023, 2024, 2024, 2026]

// Map UID -> "EMC S1 2021", or "EMC S1 2021 + S7" for a reused map
export const EMC_MAPS = new Map<string, string>()
SEASONS.forEach((uids, i) => {
  for (const uid of uids) {
    const earlier = EMC_MAPS.get(uid)
    EMC_MAPS.set(
      uid,
      earlier ? `${earlier} + S${i + 1}` : `EMC S${i + 1} ${YEARS[i]}`
    )
  }
})
