def average(marks):
    total = 0
    for mark in marks:
        total = total + mark
    return (total / len(marks))
def grade(mark):
# start
    if mark >= 70:
        return ("A")
    elif mark >= 50:
        return ("B")
    else:
        return ("C")
    elif mark > 50: #distractor
# end
marks = []
for count in range(3):
    marks.append(int(input("Mark: ")))
# start
mean = average(marks)
print("Average {:.1f} gives grade {}".format(mean, grade(mean)))
print("Average {:.1f} gives grade {}".format(mean, grade(marks))) #distractor
# end
