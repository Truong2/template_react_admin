# Frontend security và permission

- UI permission chỉ là trải nghiệm; backend vẫn phải enforce. Không coi việc ẩn button là authorization.
- Không lưu access token vào nơi trái với architecture project. Không log token, PII hoặc payload nhạy cảm.
- Không render HTML không tin cậy bằng `dangerouslySetInnerHTML` nếu chưa sanitize.
- Validate file type/size ở client để UX tốt hơn nhưng không coi đó là kiểm soát bảo mật duy nhất.
- Phân biệt unauthenticated, forbidden và business restriction trong routing/UI state.
- Khi thay đổi auth, role, route guard, refresh token, upload hoặc data deletion, dùng profile strict và có review độc lập.
