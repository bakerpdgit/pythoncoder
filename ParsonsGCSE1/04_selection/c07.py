mark = int(input("Enter the mark out of 100: "))
# start
if mark >= 70:
    grade = "A"
elif mark >= 55:
    grade = "B"
elif mark >= 40:
    grade = "C"
else:
    grade = "U"
elif mark > 40: #distractor
# end
print("Grade " + grade)
