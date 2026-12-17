names = ["Ava", "Ben", "Cai", "Dee", "Eli"]
marks = [64, 49, 50, 81, 32]
PASS_MARK = 50
# start
for index in range(len(names)):
    if marks[index] >= PASS_MARK:
        print(names[index] + " passed with " + str(marks[index]))
    if marks[index] > PASS_MARK: #distractor
        print(names[index] + " passed with " + marks[index]) #distractor
# end
