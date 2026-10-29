# Định hướng i18n và nội dung đa ngôn ngữ

Tài liệu này ghi lại hướng đi cho các giai đoạn mở rộng quốc tế hóa Bếp Nhà. Đây là roadmap để tham khảo khi bắt đầu các task sau, không phải quyết định bật dịch tự động ngay.

## Trạng thái hiện tại

- Giao diện web có tiếng Việt và tiếng Anh, chọn ngôn ngữ theo browser lần đầu và cho phép đổi thủ công.
- Các chuỗi giao diện được dịch ở client.
- Nội dung do người dùng viết (tên món, mô tả, nguyên liệu, bước nấu, bình luận) hiện giữ nguyên ngôn ngữ gốc.
- Cơ sở dữ liệu hiện có `Recipe` cùng các bảng riêng `RecipeIngredient` và `RecipeStep`; `quantity` và `unit` đang lưu dưới dạng chuỗi.

## Nguyên tắc thiết kế

1. **Tách giao diện khỏi nội dung.** Bản dịch UI và bản dịch công thức có lifecycle, quyền, fallback và kiểm duyệt riêng.
2. **Giữ nguyên bản gốc.** Bản dịch không ghi đè nội dung do tác giả tạo.
3. **Lưu locale rõ ràng.** Dùng mã locale BCP 47 (`vi`, `en`, `ja-JP`) thay vì suy luận ngôn ngữ bài viết từ ngôn ngữ giao diện hoặc quốc gia.
4. **Chỉ hiển thị bản dịch tương ứng với bản gốc hiện tại.** Khi nội dung nguồn thay đổi, bản dịch cũ phải được đánh dấu stale và không được coi là bản dịch mới nhất.
5. **Giữ nguyên quyền truy cập và kiểm duyệt.** Bản dịch không được làm lộ draft, private, unlisted, hidden hoặc deleted content.
6. **Cho phép fallback minh bạch.** Khi chưa có bản dịch, hiển thị nội dung gốc và cho người đọc biết ngôn ngữ đó.

## Hướng kiến trúc dữ liệu

### Bản gốc

Giữ `Recipe`, `RecipeIngredient` và `RecipeStep` làm nguồn dữ liệu chuẩn. Bổ sung locale gốc cho nội dung công thức khi bắt đầu hỗ trợ dịch UGC. Tác giả có thể chọn ngôn ngữ; mặc định theo giao diện chỉ là gợi ý và phải chỉnh được.

### Bản dịch

Ưu tiên các bản ghi quan hệ để giữ nguyên khóa ngoại, thứ tự, quyền sửa riêng từng mục và audit history:

- `RecipeTranslation`: `recipeId`, `locale`, các trường văn bản của công thức, trạng thái, provenance, revision/hash nguồn, thời điểm dịch và thông tin duyệt.
- `RecipeIngredientTranslation`: `recipeIngredientId`, `locale`, `displayName`, `note`.
- `RecipeStepTranslation`: `recipeStepId`, `locale`, `instruction`.

Các bảng dịch cần unique constraint phù hợp, chẳng hạn `(recipeId, locale)` cho bản dịch tổng thể và `(recipeIngredientId, locale)` / `(recipeStepId, locale)` cho bản dịch từng mục. `RecipeTranslation` không nên chứa nguyên liệu và bước nấu dạng JSON để tránh tách rời dữ liệu dịch khỏi các row nguồn đang được chuẩn hóa.

Số lượng, đơn vị, thứ tự, ảnh và thời lượng tiếp tục gắn với dữ liệu nguyên liệu/bước nguồn. Dịch tên nguyên liệu hoặc ghi chú không được thay đổi định lượng.

### Trạng thái và nguồn dịch

Trạng thái tối thiểu cần phân biệt: `PENDING`, `READY`, `FAILED`, `STALE`, `REJECTED`. Ghi nhận nguồn dịch (`AI` hoặc `HUMAN`), provider/model nếu có, phiên bản nguồn, người duyệt và lịch sử thay đổi. Bản dịch do người duyệt xác nhận không được tự động ghi đè bởi lần chạy AI tiếp theo.

## Vòng đời dịch UGC

1. Tác giả viết công thức trong ngôn ngữ đã chọn.
2. Công thức đi qua quy trình draft và moderation hiện có.
3. Sau khi công thức đủ điều kiện công khai, worker nền tạo bản dịch cho các locale được hỗ trợ. Tạo bản dịch không chặn việc xuất bản bản gốc.
4. Job phải idempotent theo công thức, locale và revision nguồn; có retry, giới hạn tốc độ, ngân sách và trạng thái lỗi có thể theo dõi.
5. Bản dịch chỉ hiển thị khi `READY`, revision còn khớp và công thức nguồn vẫn có quyền hiển thị tương ứng.
6. Khi tác giả sửa nội dung, đánh dấu bản dịch liên quan `STALE`, xếp lịch dịch lại và giữ bản dịch cũ khỏi vị trí hiển thị như bản mới nhất.
7. Không gửi draft hoặc nội dung private tới dịch vụ ngoài nếu chưa có chính sách và cơ sở đồng ý rõ ràng. Trước khi chọn provider cần quyết định cách xử lý dữ liệu, retention, chi phí và secrets.

## UI cho bản dịch

- Có thể xem bản gốc từ trang bản dịch và quay lại locale đang chọn.
- Gắn nhãn rõ ràng khi nội dung được dịch tự động; chỉ gắn nhãn cho nội dung AI, không áp dụng cho bản dịch do người duyệt tạo.
- Nếu thiếu bản dịch, hiển thị bản gốc kèm thông báo ngôn ngữ nguồn.
- Không để lựa chọn ngôn ngữ UI làm thay đổi ngôn ngữ nội dung mà tác giả đang soạn.
- Nếu mở URL riêng theo locale, cần định nghĩa slug, canonical, hreflang và fallback trước khi triển khai SEO đa ngôn ngữ.

## Đóng góp bản dịch từ cộng đồng

Giai đoạn cộng đồng nên bắt đầu bằng **đề xuất chỉnh sửa**, không cho phép người dùng trực tiếp sửa bản dịch chính. Lưu người đề xuất, nội dung trước/sau, thời điểm, quyết định duyệt và audit log. Tác giả hoặc editor duyệt; moderator có thể xử lý báo cáo. Vote chỉ nên giúp xếp thứ tự ưu tiên, không tự động thay bản dịch được xuất bản. Cần có rate limit, lịch sử phiên bản và rollback.

## Glossary ẩm thực

Glossary là gợi ý theo locale và ngữ cảnh, không phải phép thay thế chuỗi toàn cục. Ví dụ:

- `nước mắm` thường dịch là `fish sauce`.
- `bánh mì` có thể là `bread` hoặc tên món sandwich Việt Nam; cần xét ngữ cảnh, có thể dùng `Vietnamese bánh mì sandwich`.
- `mắm tôm` có thể diễn giải là `fermented shrimp paste`.

Cho editor cập nhật term và ghi chú ngữ cảnh. Kết quả AI vẫn cần được đánh giá, nhất là các thuật ngữ vùng miền và cách chế biến.

## Chuyển đổi đơn vị là roadmap riêng

Không tự chuyển mọi đơn vị từ locale. Cup sang gram phụ thuộc nguyên liệu; “bát” không có thể tích chuẩn thống nhất; các lượng dạng `vừa đủ`, khoảng số và phân số cần được giữ đúng.

Trước khi xây bộ chuyển đổi, cần thiết kế quantity có cấu trúc hoặc trường canonical bổ sung, giữ nguyên chuỗi hiển thị gốc, định nghĩa dimension và bảng quy đổi theo nguyên liệu. Chỉ tự chuyển các trường hợp có quy tắc đáng tin cậy; ghi rõ khi giá trị là xấp xỉ. Không suy diễn cân nặng từ đơn vị thể tích nếu thiếu dữ liệu nguyên liệu.

## Các giai đoạn đề xuất

### Giai đoạn 1 — UI i18n

- Tiếp tục mở rộng resource theo locale với key ổn định, fallback rõ ràng, pluralization và định dạng ngày/số.
- Giữ nội dung UGC nguyên bản.
- Chốt danh sách locale được hỗ trợ và quy tắc mặc định.

**Hoàn thành khi:** các trang UI được dịch nhất quán; thiếu key có fallback; locale document và định dạng ngày/số chính xác; các flow auth, tìm kiếm, recipe, moderation có kiểm thử.

### Giai đoạn 2 — Bản dịch UGC có kiểm soát

- Chốt locale gốc và schema quan hệ cho recipe, ingredient, step.
- Thêm unique constraints, migration, API đọc bản dịch và fallback bản gốc.
- Ban đầu cho phép bản dịch do editor tạo để kiểm tra mô hình dữ liệu và UI.

**Hoàn thành khi:** quyền và visibility giống nguồn; không có bản dịch trùng; dữ liệu nguồn không bị thay đổi; sửa nguồn đánh dấu bản dịch cũ stale.

### Giai đoạn 3 — Dịch AI nền

- Chọn provider sau khi đánh giá quyền riêng tư, chất lượng, chi phí và retention.
- Tạo worker/job idempotent, retry, rate limit, ngân sách và quan sát trạng thái.
- Hiển thị provenance và nhãn tự động; không tự ghi đè bản dịch được duyệt.

**Hoàn thành khi:** lỗi provider không chặn xuất bản bản gốc; private content không bị gửi ngoài phạm vi cho phép; job retry an toàn; bản dịch stale không xuất hiện như dữ liệu mới.

### Giai đoạn 4 — Quy trình cộng đồng

- Thêm đề xuất chỉnh sửa, duyệt, audit, báo cáo, giới hạn spam và rollback.
- Dùng vote để ưu tiên review, không tự động xuất bản.

### Giai đoạn 5 — Đơn vị và glossary nâng cao

- Xây quantity model, bảng quy đổi theo ingredient và bộ glossary có phiên bản.
- Tách kiểm thử độ chính xác chuyển đổi khỏi kiểm thử bản dịch.

## Quyết định cần chốt trước khi bắt đầu giai đoạn 2

- Locale nào được hỗ trợ đầu tiên và locale mặc định là gì?
- Tác giả chọn source locale hay hệ thống tự phát hiện rồi cho xác nhận?
- Chỉ dịch công thức đã được duyệt/xuất bản hay có ngoại lệ nào?
- Có hiển thị bản dịch AI ngay sau khi hoàn thành hay cần editor duyệt trước?
- Tìm kiếm có tìm trong các locale translation không?
- URL bản dịch dùng slug riêng hay một URL recipe với locale query/path?
- Nội dung nào được phép gửi tới provider bên ngoài, và chính sách đồng ý/retention là gì?
- Ai có quyền duyệt bản dịch cộng đồng và thời hạn lưu lịch sử ra sao?

## Ngoài phạm vi của tài liệu này

Tài liệu này định hướng sản phẩm và kỹ thuật cho các giai đoạn tương lai. Nó không yêu cầu bật dịch AI, thêm provider, thay đổi schema hoặc xây bộ chuyển đổi đơn vị ngay lập tức.
