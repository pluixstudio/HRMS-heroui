-- Unique constraints for idempotent seed upserts (department by code, leave type by name).
CREATE UNIQUE INDEX "departments_code_key" ON "departments"("code");

CREATE UNIQUE INDEX "leave_types_name_key" ON "leave_types"("name");
